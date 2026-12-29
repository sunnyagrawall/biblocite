import { checkRateLimit, rateLimitHeaders } from "@/lib/api-keys";
import { extractDoi, lookupDoiMetadata } from "@/lib/crossref";
import {
  AppError,
  assertSameOrigin,
  createRequestId,
  getClientIp,
  jsonError,
  jsonSuccess,
  parseJsonBody,
} from "@/lib/http";
import { doiLookupSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const requestId = createRequestId();
  try {
    assertSameOrigin(request);
    const rl = checkRateLimit(`ui:${getClientIp(request)}`, 25);
    if (!rl.allowed) {
      throw new AppError(
        429,
        "RATE_LIMIT_EXCEEDED",
        `Too many requests. Retry in ${rl.retryAfterSec}s.`
      );
    }

    const body = await parseJsonBody(request);
    const parsed = doiLookupSchema.safeParse(body);
    if (!parsed.success) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Please enter a valid DOI.",
        parsed.error.flatten()
      );
    }

    const doi = extractDoi(parsed.data.doi);
    if (!doi) {
      throw new AppError(
        400,
        "INVALID_DOI",
        "Could not detect a valid DOI pattern (expected format like 10.1145/xxxxxxx)."
      );
    }

    const metadata = await lookupDoiMetadata(doi);
    if (!metadata) {
      throw new AppError(
        404,
        "DOI_NOT_FOUND",
        `No metadata found on Crossref for DOI '${doi}'.`
      );
    }

    return jsonSuccess(
      { doi, metadata },
      { requestId, headers: rateLimitHeaders(rl), allowCrossOrigin: false }
    );
  } catch (err) {
    return jsonError(err, { requestId, allowCrossOrigin: false });
  }
}
