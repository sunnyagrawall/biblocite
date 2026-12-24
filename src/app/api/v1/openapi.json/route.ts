import { NextResponse } from "next/server";
import { corsHeaders, handleOptions } from "@/lib/http";
import { buildOpenApiSpec } from "@/lib/openapi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return handleOptions();
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const baseUrl = `${url.protocol}//${url.host}`;
  const spec = buildOpenApiSpec(baseUrl);

  return NextResponse.json(spec, {
    status: 200,
    headers: corsHeaders({
      "Cache-Control": "no-store",
    }),
  });
}
