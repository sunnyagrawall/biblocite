import { isGeminiConfigured } from "@/lib/gemini";
import { handleOptions, jsonSuccess } from "@/lib/http";
import { CITATION_STYLES } from "@/lib/styles";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET() {
  return jsonSuccess({
    status: "ok",
    service: "BibloCite — Academic Citation & Bibliography API",
    version: "1.0.0",
    aiReady: isGeminiConfigured(),
    supportedStyles: CITATION_STYLES.map((s) => s.id),
    docsUrl: "/docs",
    openApiUrl: "/api/v1/openapi.json",
  });
}
