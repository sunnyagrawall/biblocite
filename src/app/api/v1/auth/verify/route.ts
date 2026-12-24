import { authenticateApiRequest, rateLimitHeaders } from "@/lib/api-keys";
import {
  createRequestId,
  handleOptions,
  jsonError,
  jsonSuccess,
} from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request: Request) {
  const requestId = createRequestId();
  try {
    const { key, rateLimit } = authenticateApiRequest(request);
    return jsonSuccess(
      {
        valid: true,
        key,
        rateLimit: {
          limitPerMin: rateLimit.limit,
          remaining: rateLimit.remaining,
          resetAt: new Date(rateLimit.resetAtEpochSec * 1000).toISOString(),
        },
      },
      { requestId, headers: rateLimitHeaders(rateLimit) }
    );
  } catch (err) {
    return jsonError(err, { requestId });
  }
}
