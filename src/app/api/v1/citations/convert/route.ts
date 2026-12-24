import { authenticateApiRequest, rateLimitHeaders } from "@/lib/api-keys";
import { convertCitation } from "@/lib/citations";
import {
  AppError,
  createRequestId,
  handleOptions,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from "@/lib/http";
import { convertCitationRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  let rlHeaders: Record<string, string> | undefined;
  try {
    const { rateLimit } = authenticateApiRequest(request, "citations:convert");
    rlHeaders = rateLimitHeaders(rateLimit);
    const body = await parseJsonBody(request);
    const parsed = convertCitationRequestSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid citation conversion request.",
        parsed.error.flatten()
      );
    }

    const { result, model, latencyMs } = await convertCitation(parsed.data);
    return jsonSuccess(result, {
      requestId,
      model,
      latencyMs,
      headers: rlHeaders,
    });
  } catch (err) {
    return jsonError(err, { requestId, headers: rlHeaders });
  }
}
