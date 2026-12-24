import {
  authenticateApiRequest,
  issueSignedApiKey,
  listConfiguredKeyMetadata,
  rateLimitHeaders,
} from "@/lib/api-keys";
import {
  AppError,
  createRequestId,
  handleOptions,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from "@/lib/http";
import { createApiKeyRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions(false);
}

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const { rateLimit } = authenticateApiRequest(request, "keys:admin");
    const keys = listConfiguredKeyMetadata();
    return jsonSuccess(
      {
        keys,
        note: "HMAC-signed keys (cite_live_...) are stateless and not stored server-side. Keep issued keys secure and use REVOKED_KEY_IDS for revocation.",
      },
      {
        requestId,
        headers: rateLimitHeaders(rateLimit),
        allowCrossOrigin: false,
      }
    );
  } catch (err) {
    return jsonError(err, { requestId, allowCrossOrigin: false });
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    const { rateLimit } = authenticateApiRequest(request, "keys:admin");
    const body = await parseJsonBody(request);
    const parsed = createApiKeyRequestSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid API key creation payload.",
        parsed.error.flatten()
      );
    }

    const issued = issueSignedApiKey(parsed.data);
    return jsonSuccess(
      {
        apiKey: issued.apiKey,
        metadata: issued.metadata,
        warning:
          "Copy this API key now. For security, the full key cannot be retrieved again.",
      },
      {
        status: 201,
        requestId,
        headers: rateLimitHeaders(rateLimit),
        allowCrossOrigin: false,
      }
    );
  } catch (err) {
    return jsonError(err, { requestId, allowCrossOrigin: false });
  }
}
