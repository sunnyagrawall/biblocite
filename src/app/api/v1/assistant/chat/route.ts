import { authenticateApiRequest, rateLimitHeaders } from "@/lib/api-keys";
import { askCitationAssistant } from "@/lib/citations";
import {
  AppError,
  createRequestId,
  handleOptions,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from "@/lib/http";
import { assistantChatRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  let rlHeaders: Record<string, string> | undefined;
  try {
    const { rateLimit } = authenticateApiRequest(request, "citations:write");
    rlHeaders = rateLimitHeaders(rateLimit);
    const body = await parseJsonBody(request);
    const parsed = assistantChatRequestSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid assistant chat request.",
        parsed.error.flatten()
      );
    }

    const { result, model, latencyMs } = await askCitationAssistant(
      parsed.data
    );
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
