import { handleOptions, jsonSuccess } from "@/lib/http";
import { CITATION_STYLES } from "@/lib/styles";

export const runtime = "nodejs";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET() {
  return jsonSuccess({
    count: CITATION_STYLES.length,
    styles: CITATION_STYLES,
  });
}
