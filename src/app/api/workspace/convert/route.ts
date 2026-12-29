import { checkRateLimit, rateLimitHeaders } from "@/lib/api-keys";
import { convertCitation } from "@/lib/citations";
import {
  AppError,
  assertSameOrigin,
  createRequestId,
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from "@/lib/http";
import { convertCitationRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const rl = checkRateLimit(`ui:${getClientIp(request)}`, 15);
    if (!rl.allowed) {
      throw new AppError(
        429,
        "RATE_LIMIT_EXCEEDED",
        `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`
      );
    }

    const body = await parseJsonBody(request);
    const parsed = convertCitationRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Please provide a citation and select at least one target style.",
        parsed.error.flatten()
      );
    }

    const { result, model, latencyMs } = await convertCitation(parsed.data);
    return jsonSuccess(result, {
      allowCrossOrigin: false,
      requestId,
      model,
      latencyMs,
      headers: rateLimitHeaders(rl),
    });
  } catch (err) {
    return jsonError(err, { requestId, allowCrossOrigin: false });
  }
}
