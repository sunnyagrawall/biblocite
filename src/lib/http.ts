import crypto from "crypto";
import { isIP } from "node:net";
import { NextResponse } from "next/server";
import type { ApiErrorEnvelope, ApiSuccessEnvelope } from "./types";

const MAX_JSON_BODY_BYTES = 64 * 1024; // 64 KB hard limit

export class AppError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function createRequestId(): string {
  return `req_${crypto.randomBytes(8).toString("hex")}`;
}

export function corsHeaders(
  extra?: Record<string, string>,
  allowCrossOrigin = true
): HeadersInit {
  const base: Record<string, string> = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": "no-store",
  };

  if (allowCrossOrigin) {
    base["Access-Control-Allow-Origin"] = "*";
    base["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
    base["Access-Control-Allow-Headers"] =
      "Content-Type, Authorization, X-API-Key, X-Request-ID";
    base["Access-Control-Expose-Headers"] =
      "X-Request-ID, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After";
  }

  return {
    ...base,
    ...extra,
  };
}

export function handleOptions(allowCrossOrigin = true): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(undefined, allowCrossOrigin),
  });
}

export function jsonSuccess<T>(
  data: T,
  options?: {
    status?: number;
    requestId?: string;
    model?: string;
    latencyMs?: number;
    headers?: Record<string, string>;
    allowCrossOrigin?: boolean;
  }
): NextResponse<ApiSuccessEnvelope<T>> {
  const requestId = options?.requestId ?? createRequestId();
  const payload: ApiSuccessEnvelope<T> = {
    success: true,
    data,
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
      ...(options?.model ? { model: options.model } : {}),
      ...(options?.latencyMs !== undefined
        ? { latencyMs: options.latencyMs }
        : {}),
    },
  };

  return NextResponse.json(payload, {
    status: options?.status ?? 200,
    headers: corsHeaders(
      {
        "X-Request-ID": requestId,
        ...(options?.headers ?? {}),
      },
      options?.allowCrossOrigin ?? true
    ),
  });
}

export function jsonError(
  error: unknown,
  options?: {
    requestId?: string;
    headers?: Record<string, string>;
    allowCrossOrigin?: boolean;
  }
): NextResponse<ApiErrorEnvelope> {
  const requestId = options?.requestId ?? createRequestId();

  let status = 500;
  let code = "INTERNAL_SERVER_ERROR";
  let message = "An unexpected server error occurred.";
  let details: unknown;

  if (error instanceof AppError) {
    status = error.status;
    code = error.code;
    message = error.message;
    details = error.details;
  } else {
    // Log full details only server-side; never expose stack traces or raw internals to clients.
    console.error(`[${requestId}] Unhandled error:`, error instanceof Error ? error.message : "unknown");
  }

  const payload: ApiErrorEnvelope = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
    },
  };

  return NextResponse.json(payload, {
    status,
    headers: corsHeaders(
      {
        "X-Request-ID": requestId,
        ...(options?.headers ?? {}),
      },
      options?.allowCrossOrigin ?? true
    ),
  });
}

export function assertSameOrigin(request: Request): void {
  // Block cross-site Fetch Metadata requests immediately
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    throw new AppError(
      403,
      "CROSS_ORIGIN_DENIED",
      "Cross-site requests to workspace endpoints are blocked. Use /api/v1/* with an API key."
    );
  }

  // Require custom UI header so plain cross-site forms/scrapers cannot abuse workspace routes
  const uiHeader = request.headers.get("x-biblocite-ui");
  if (uiHeader !== "1") {
    throw new AppError(
      403,
      "WORKSPACE_CLIENT_REQUIRED",
      "Workspace UI routes are reserved for the BibloCite web app. External applications must use /api/v1/* with an API key."
    );
  }

  const target = new URL(request.url);
  // Next can use an internal hostname in request.url. Host identifies the HTTP target.
  const host = request.headers.get("host") ?? target.host;
  const scheme = process.env.VERCEL === "1" ? "https:" : target.protocol;
  const expectedOrigin = scheme + "//" + host.toLowerCase();
  let origin = request.headers.get("origin");
  if (origin === null) {
    try {
      origin = new URL(request.headers.get("referer") ?? "").origin;
    } catch {
      throw new AppError(403, "INVALID_ORIGIN", "A valid request origin is required.");
    }
  }
  if (origin !== expectedOrigin) {
    throw new AppError(403, "CROSS_ORIGIN_DENIED", "Workspace requests must come from the same origin.");
  }
}

export function getClientIp(request: Request): string {
  const ip = request.headers.get("x-vercel-forwarded-for")?.trim();
  return process.env.VERCEL === "1" && ip && isIP(ip) ? ip : "local";
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (contentType.split(";", 1)[0].trim() !== "application/json") {
    throw new AppError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type must be application/json."
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const len = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(len) && len > MAX_JSON_BODY_BYTES) {
      throw new AppError(
        413,
        "PAYLOAD_TOO_LARGE",
        `Request body exceeds the maximum allowed size of ${MAX_JSON_BODY_BYTES / 1024} KB.`
      );
    }
  }

  const reader = request.body?.getReader();
  if (!reader) throw new AppError(400, "INVALID_JSON", "A JSON object is required.");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let rawText = "";
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_JSON_BODY_BYTES) {
        throw new AppError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB.");
      }
      rawText += decoder.decode(value, { stream: true });
    }
    rawText += decoder.decode();
  } catch (err) {
    void reader.cancel().catch(() => {});
    if (err instanceof AppError) throw err;
    throw new AppError(400, "INVALID_BODY", "Could not read UTF-8 request body.");
  } finally {
    reader.releaseLock();
  }

  try {
    const parsed: unknown = JSON.parse(rawText);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("not-object");
    }
    return parsed;
  } catch {
    throw new AppError(
      400,
      "INVALID_JSON",
      "Request body must be a valid JSON object."
    );
  }
}
