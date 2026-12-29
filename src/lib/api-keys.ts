import crypto from "crypto";
import { AppError } from "./http";
import type { ApiKeyScope } from "./types";

const SIGNED_KEY_PREFIX = "cite_live_";

export interface AuthenticatedKey {
  id: string;
  label: string;
  prefix: string;
  scopes: ApiKeyScope[];
  rateLimitPerMin: number;
  source: "signed" | "env_static" | "admin";
  createdAt: string;
  expiresAt?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtEpochSec: number;
  retryAfterSec: number;
}

interface SignedKeyPayload {
  id: string;
  lbl: string;
  scp: ApiKeyScope[];
  rpm: number;
  iat: number;
  exp: number;
}

interface StaticKeyConfig {
  id: string;
  label: string;
  key: string;
  scopes: ApiKeyScope[];
  rateLimitPerMin: number;
}

// In-memory sliding window store (resets per serverless cold start)
const rateBuckets = new Map<string, number[]>();
const MAX_RATE_BUCKETS = 10_000;
let nextBucketSweep = 0;
// Runtime revocation list for the current instance (combine with REVOKED_KEY_IDS env var for persistent revocation)
const runtimeRevokedIds = new Set<string>();

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = sha256(a);
  const bufB = sha256(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

const PLACEHOLDER_SECRETS = new Set([
  "your_admin_api_key_here",
  "your_random_signing_secret_here",
  "your_gemini_api_key_here",
  "changeme",
  "replace_me",
]);

function isStrongConfiguredSecret(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length < 16) return false;
  if (PLACEHOLDER_SECRETS.has(trimmed.toLowerCase())) return false;
  return true;
}

function getSigningSecret(): string | null {
  const secret = process.env.API_KEY_SIGNING_SECRET?.trim();
  if (isStrongConfiguredSecret(secret)) return secret;
  const fallback = process.env.ADMIN_API_KEY?.trim();
  if (isStrongConfiguredSecret(fallback)) return fallback;
  return null;
}

function getAdminKey(): string | null {
  const key = process.env.ADMIN_API_KEY?.trim();
  return isStrongConfiguredSecret(key) ? key : null;
}

function getRevokedKeyIds(): Set<string> {
  const set = new Set(runtimeRevokedIds);
  const raw = process.env.REVOKED_KEY_IDS?.trim();
  if (raw) {
    for (const id of raw.split(",")) {
      const trimmed = id.trim();
      if (trimmed) set.add(trimmed);
    }
  }
  return set;
}

function parseStaticKeys(): StaticKeyConfig[] {
  const raw = process.env.APP_API_KEYS?.trim();
  if (!raw) return [];

  if (raw.startsWith("[")) {
    try {
      const parsed = JSON.parse(raw) as Partial<StaticKeyConfig>[];
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => typeof item.key === "string" && item.key.length >= 8)
        .map((item, idx) => ({
          id: item.id?.trim() || `key_env_${idx + 1}`,
          label: item.label?.trim() || `Configured Key ${idx + 1}`,
          key: item.key!.trim(),
          scopes:
            Array.isArray(item.scopes) && item.scopes.length > 0
              ? (item.scopes as ApiKeyScope[])
              : ["citations:write", "citations:validate", "citations:convert"],
          rateLimitPerMin:
            typeof item.rateLimitPerMin === "number" &&
            item.rateLimitPerMin > 0
              ? item.rateLimitPerMin
              : 20,
        }));
    } catch {
      return [];
    }
  }

  // CSV format: key:label:scope1|scope2:rpm
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry, idx) => {
      const [key, label, ...settings] = entry.split(":");
      const rpmStr = settings.length > 1 && /^\d+$/.test(settings[settings.length - 1])
        ? settings.pop()
        : undefined;
      const scopeStr = settings.join(":");
      const scopes = scopeStr
        ? (scopeStr
            .split("|")
            .map((s) => s.trim())
            .filter(Boolean) as ApiKeyScope[])
        : ([
            "citations:write",
            "citations:validate",
            "citations:convert",
          ] as ApiKeyScope[]);
      const rpm = Number.parseInt(rpmStr ?? "", 10);
      return {
        id: `key_env_${idx + 1}`,
        label: label?.trim() || `Configured Key ${idx + 1}`,
        key: key?.trim() ?? "",
        scopes,
        rateLimitPerMin: Number.isFinite(rpm) && rpm > 0 ? rpm : 20,
      };
    })
    .filter((k) => k.key.length >= 8);
}

function maskKeyPrefix(rawKey: string): string {
  if (rawKey.length < 28) return `${rawKey.slice(0, 4)}...`;
  return `${rawKey.slice(0, 10)}...${rawKey.slice(-4)}`;
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload, "utf8")
    .digest("base64url");
}

export function isAuthConfigured(): boolean {
  return Boolean(getAdminKey() || getSigningSecret() || parseStaticKeys().length > 0);
}

export function listConfiguredKeyMetadata(): AuthenticatedKey[] {
  const revoked = getRevokedKeyIds();
  const staticKeys = parseStaticKeys()
    .filter((k) => !revoked.has(k.id))
    .map<AuthenticatedKey>((k) => ({
      id: k.id,
      label: k.label,
      prefix: maskKeyPrefix(k.key),
      scopes: k.scopes,
      rateLimitPerMin: k.rateLimitPerMin,
      source: "env_static",
      createdAt: "configured-in-env",
    }));

  const adminKey = getAdminKey();
  if (adminKey) {
    staticKeys.unshift({
      id: "key_admin_root",
      label: "Root Admin Key (ADMIN_API_KEY)",
      prefix: maskKeyPrefix(adminKey),
      scopes: [
        "citations:write",
        "citations:validate",
        "citations:convert",
        "keys:admin",
      ],
      rateLimitPerMin: 60,
      source: "admin",
      createdAt: "configured-in-env",
    });
  }

  return staticKeys;
}

export function issueSignedApiKey(input: {
  label: string;
  scopes: ApiKeyScope[];
  rateLimitPerMin: number;
  expiresInDays: number;
}): { apiKey: string; metadata: AuthenticatedKey } {
  const secret = getSigningSecret();
  if (!secret) {
    throw new AppError(
      503,
      "AUTH_SIGNING_NOT_CONFIGURED",
      "Set API_KEY_SIGNING_SECRET or ADMIN_API_KEY (min 16 chars) in .env.local or Vercel Environment Variables before minting API keys."
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + input.expiresInDays * 86400;
  const id = `key_${crypto.randomBytes(6).toString("hex")}`;

  const payload: SignedKeyPayload = {
    id,
    lbl: input.label,
    scp: input.scopes,
    rpm: input.rateLimitPerMin,
    iat: nowSec,
    exp: expSec,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const signature = signPayload(encoded, secret);
  const apiKey = `${SIGNED_KEY_PREFIX}${encoded}.${signature}`;

  return {
    apiKey,
    metadata: {
      id,
      label: input.label,
      prefix: maskKeyPrefix(apiKey),
      scopes: input.scopes,
      rateLimitPerMin: input.rateLimitPerMin,
      source: "signed",
      createdAt: new Date(nowSec * 1000).toISOString(),
      expiresAt: new Date(expSec * 1000).toISOString(),
    },
  };
}

export function revokeKeyId(id: string): {
  id: string;
  revokedInInstance: boolean;
  envHint: string;
} {
  const normalized = id.trim();
  if (!normalized || normalized === "key_admin_root") {
    throw new AppError(
      400,
      "INVALID_KEY_ID",
      "Cannot revoke the root admin key or an empty key ID."
    );
  }
  runtimeRevokedIds.add(normalized);
  return {
    id: normalized,
    revokedInInstance: true,
    envHint: `To persist revocation across all serverless restarts, add '${normalized}' to REVOKED_KEY_IDS in your environment variables.`,
  };
}

export function extractApiKeyFromRequest(request: Request): string | null {
  const xApiKey = request.headers.get("x-api-key")?.trim();
  if (xApiKey) return xApiKey;

  const authHeader = request.headers.get("authorization")?.trim();
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match?.[1]) return match[1].trim();
  }

  return null;
}

export function checkRateLimit(
  bucketKey: string,
  limitPerMin: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = 60_000;
  const windowStart = now - windowMs;

  if (rateBuckets.size >= 1000 && now >= nextBucketSweep) {
    for (const [key, list] of rateBuckets) {
      if (list[list.length - 1] <= windowStart) rateBuckets.delete(key);
    }
    nextBucketSweep = now + windowMs;
  }

  if (!rateBuckets.has(bucketKey) && rateBuckets.size >= MAX_RATE_BUCKETS) {
    return {
      allowed: false,
      limit: limitPerMin,
      remaining: 0,
      resetAtEpochSec: Math.ceil(nextBucketSweep / 1000),
      retryAfterSec: Math.max(1, Math.ceil((nextBucketSweep - now) / 1000)),
    };
  }

  const timestamps = (rateBuckets.get(bucketKey) ?? []).filter(
    (t) => t > windowStart
  );

  if (timestamps.length >= limitPerMin) {
    const oldest = timestamps[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSec = Math.max(1, Math.ceil((resetAt - now) / 1000));
    rateBuckets.set(bucketKey, timestamps);
    return {
      allowed: false,
      limit: limitPerMin,
      remaining: 0,
      resetAtEpochSec: Math.ceil(resetAt / 1000),
      retryAfterSec,
    };
  }

  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);

  return {
    allowed: true,
    limit: limitPerMin,
    remaining: Math.max(0, limitPerMin - timestamps.length),
    resetAtEpochSec: Math.ceil((now + windowMs) / 1000),
    retryAfterSec: 0,
  };
}

export function rateLimitHeaders(rl: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(rl.limit),
    "X-RateLimit-Remaining": String(rl.remaining),
    "X-RateLimit-Reset": String(rl.resetAtEpochSec),
  };
  if (!rl.allowed) {
    headers["Retry-After"] = String(rl.retryAfterSec);
  }
  return headers;
}

export function verifyApiKey(rawKey: string): AuthenticatedKey {
  const revokedIds = getRevokedKeyIds();

  // 1. Check root ADMIN_API_KEY
  const adminKey = getAdminKey();
  if (adminKey && timingSafeEqualString(rawKey, adminKey)) {
    return {
      id: "key_admin_root",
      label: "Root Admin Key (ADMIN_API_KEY)",
      prefix: maskKeyPrefix(rawKey),
      scopes: [
        "citations:write",
        "citations:validate",
        "citations:convert",
        "keys:admin",
      ],
      rateLimitPerMin: 60,
      source: "admin",
      createdAt: "configured-in-env",
    };
  }

  // 2. Check static keys configured in APP_API_KEYS
  for (const cfg of parseStaticKeys()) {
    if (timingSafeEqualString(rawKey, cfg.key)) {
      if (revokedIds.has(cfg.id)) {
        throw new AppError(
          403,
          "API_KEY_REVOKED",
          "This API key has been revoked."
        );
      }
      return {
        id: cfg.id,
        label: cfg.label,
        prefix: maskKeyPrefix(rawKey),
        scopes: cfg.scopes,
        rateLimitPerMin: cfg.rateLimitPerMin,
        source: "env_static",
        createdAt: "configured-in-env",
      };
    }
  }

  // 3. Check stateless HMAC-signed keys (cite_live_<payload>.<signature>)
  if (rawKey.startsWith(SIGNED_KEY_PREFIX)) {
    const secret = getSigningSecret();
    if (!secret) {
      throw new AppError(
        503,
        "AUTH_NOT_CONFIGURED",
        "Server API key verification is not configured. Set API_KEY_SIGNING_SECRET or ADMIN_API_KEY."
      );
    }

    const tokenBody = rawKey.slice(SIGNED_KEY_PREFIX.length);
    const dotIndex = tokenBody.indexOf(".");
    if (dotIndex <= 0) {
      throw new AppError(
        401,
        "INVALID_API_KEY",
        "Malformed API key structure."
      );
    }

    const encodedPayload = tokenBody.slice(0, dotIndex);
    const providedSig = tokenBody.slice(dotIndex + 1);
    const expectedSig = signPayload(encodedPayload, secret);

    if (!timingSafeEqualString(providedSig, expectedSig)) {
      throw new AppError(
        401,
        "INVALID_API_KEY",
        "API key signature verification failed."
      );
    }

    let payload: SignedKeyPayload;
    try {
      payload = JSON.parse(
        Buffer.from(encodedPayload, "base64url").toString("utf8")
      ) as SignedKeyPayload;
    } catch {
      throw new AppError(401, "INVALID_API_KEY", "Corrupted API key payload.");
    }

    if (revokedIds.has(payload.id)) {
      throw new AppError(
        403,
        "API_KEY_REVOKED",
        "This API key has been revoked."
      );
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp === "number" && nowSec > payload.exp) {
      throw new AppError(
        401,
        "API_KEY_EXPIRED",
        "This API key has expired. Request a new key from the administrator."
      );
    }

    return {
      id: payload.id,
      label: payload.lbl,
      prefix: maskKeyPrefix(rawKey),
      scopes: Array.isArray(payload.scp) ? payload.scp : [],
      rateLimitPerMin:
        typeof payload.rpm === "number" && payload.rpm > 0 ? payload.rpm : 20,
      source: "signed",
      createdAt: new Date(payload.iat * 1000).toISOString(),
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    };
  }

  throw new AppError(
    401,
    "INVALID_API_KEY",
    "Invalid API key. Provide a valid key via 'X-API-Key' or 'Authorization: Bearer <key>'."
  );
}

export function authenticateApiRequest(
  request: Request,
  requiredScope?: ApiKeyScope
): { key: AuthenticatedKey; rateLimit: RateLimitResult } {
  const rawKey = extractApiKeyFromRequest(request);
  if (!rawKey) {
    throw new AppError(
      401,
      "MISSING_API_KEY",
      "Authentication required. Pass your API key using the 'X-API-Key' header or 'Authorization: Bearer <key>'."
    );
  }

  const key = verifyApiKey(rawKey);

  if (
    requiredScope &&
    !key.scopes.includes(requiredScope) &&
    !key.scopes.includes("keys:admin")
  ) {
    throw new AppError(
      403,
      "INSUFFICIENT_SCOPE",
      `This API key lacks the required scope '${requiredScope}'.`
    );
  }

  const rateLimit = checkRateLimit(`key:${key.id}`, key.rateLimitPerMin);
  if (!rateLimit.allowed) {
    throw new AppError(
      429,
      "RATE_LIMIT_EXCEEDED",
      `Rate limit exceeded (${rateLimit.limit} requests/min). Retry in ${rateLimit.retryAfterSec}s.`,
      {
        limit: rateLimit.limit,
        retryAfterSec: rateLimit.retryAfterSec,
      }
    );
  }

  return { key, rateLimit };
}
