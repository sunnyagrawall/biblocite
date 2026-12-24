import {
  authenticateApiRequest,
  rateLimitHeaders,
  revokeKeyId,
} from "@/lib/api-keys";
import {
  createRequestId,
  handleOptions,
  jsonError,
  jsonSuccess,
} from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions(false);
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();
  try {
    const { rateLimit } = authenticateApiRequest(request, "keys:admin");
    const { id } = await context.params;
    const result = revokeKeyId(id);
    return jsonSuccess(result, {
      requestId,
      headers: rateLimitHeaders(rateLimit),
      allowCrossOrigin: false,
    });
  } catch (err) {
    return jsonError(err, { requestId, allowCrossOrigin: false });
  }
}
