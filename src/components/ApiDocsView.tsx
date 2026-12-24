"use client";

import { Download, Loader2, Lock, Play, Unlock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyButton } from "./CopyButton";

interface EndpointDoc {
  method: "GET" | "POST" | "DELETE";
  path: string;
  auth: "Public" | "API Key" | "Admin API Key";
  scope?: string;
  summary: string;
  description: string;
  sampleBody?: Record<string, unknown>;
  responses: string[];
}

const ENDPOINTS: EndpointDoc[] = [
  {
    method: "GET",
    path: "/api/v1/health",
    auth: "Public",
    summary: "Service health & status",
    description:
      "Reports API status, version, supported styles, and AI readiness flag without exposing internal model names, environment details, or secrets.",
    responses: ["200 OK"],
  },
  {
    method: "GET",
    path: "/api/v1/styles",
    auth: "Public",
    summary: "List supported academic citation styles",
    description:
      "Returns all 6 citation style definitions (APA 7, MLA 9, IEEE, Chicago 17, Harvard, Vancouver) with discipline notes and example references.",
    responses: ["200 OK"],
  },
  {
    method: "GET",
    path: "/api/v1/openapi.json",
    auth: "Public",
    summary: "Download OpenAPI 3.1.0 specification",
    description:
      "Machine-readable OpenAPI schema compatible with Postman, Insomnia, Swagger UI, and code generators.",
    responses: ["200 OK"],
  },
  {
    method: "GET",
    path: "/api/v1/auth/verify",
    auth: "API Key",
    summary: "Verify an external API key",
    description:
      "Validates the caller's API key and returns safe key metadata (id, label, prefix, scopes, expiry) and remaining rate-limit quota.",
    responses: ["200 OK", "401 Unauthorized", "403 Revoked"],
  },
  {
    method: "POST",
    path: "/api/v1/assistant/chat",
    auth: "API Key",
    scope: "citations:write",
    summary: "Conversational citation assistant",
    description:
      "Multi-turn Gemini AI assistant that answers citation style rules, reviews saved library entries, explains differences, and optionally returns a structured citation + BibTeX.",
    sampleBody: {
      message: "How do I cite a YouTube video in APA 7th?",
      style: "apa7",
    },
    responses: ["200 OK", "400", "401", "403", "429", "503"],
  },
  {
    method: "POST",
    path: "/api/v1/citations/generate",
    auth: "API Key",
    scope: "citations:write",
    summary: "Generate a single citation",
    description:
      "Generates formatted reference text, parenthetical & narrative in-text citations, BibTeX, extracted metadata, completeness score, and warnings. Automatically enriches DOIs via Crossref when lookupDoi is true.",
    sampleBody: {
      style: "apa7",
      rawInput:
        "Attention Is All You Need, Ashish Vaswani et al., NeurIPS 2017, pp. 5998-6008",
      lookupDoi: true,
    },
    responses: [
      "200 OK",
      "400 Validation Error",
      "401 Unauthorized",
      "403 Scope/Revoked",
      "429 Rate Limit",
      "503 Not Configured",
    ],
  },
  {
    method: "POST",
    path: "/api/v1/citations/bibliography",
    auth: "API Key",
    scope: "citations:write",
    summary: "Generate a batch bibliography",
    description:
      "Accepts 1–25 source strings, formats them uniformly, optionally deduplicates and sorts, and returns a complete bibliography plus BibTeX collection.",
    sampleBody: {
      style: "ieee",
      sortOrder: "numeric",
      deduplicate: true,
      sources: [
        "Attention Is All You Need, Vaswani et al., NeurIPS 2017",
        "Deep Residual Learning for Image Recognition, He et al., CVPR 2016",
      ],
    },
    responses: ["200 OK", "400", "401", "403", "429", "503"],
  },
  {
    method: "POST",
    path: "/api/v1/citations/validate",
    auth: "API Key",
    scope: "citations:validate",
    summary: "Validate and fix an existing citation",
    description:
      "Audits an existing citation against the chosen style manual, returns detected style, accuracy score (0–100), itemized issues, and corrected output.",
    sampleBody: {
      citation:
        "Vaswani A. (2017) Attention Is All You Need. NeurIPS 30, 5998-6008",
      targetStyle: "apa7",
    },
    responses: ["200 OK", "400", "401", "403", "429", "503"],
  },
  {
    method: "POST",
    path: "/api/v1/citations/convert",
    auth: "API Key",
    scope: "citations:convert",
    summary: "Convert a citation across styles",
    description:
      "Detects the source style, extracts metadata, and converts a citation into 1–6 target citation styles simultaneously.",
    sampleBody: {
      citation:
        '[1] A. Vaswani et al., "Attention is all you need," in Adv. Neural Inf. Process. Syst., vol. 30, 2017, pp. 5998–6008.',
      sourceStyle: "ieee",
      targetStyles: ["apa7", "mla9", "harvard"],
    },
    responses: ["200 OK", "400", "401", "403", "429", "503"],
  },
  {
    method: "POST",
    path: "/api/v1/keys",
    auth: "Admin API Key",
    scope: "keys:admin",
    summary: "Issue a new structured client API key",
    description:
      "Mints a stateless HMAC-SHA256 signed API key (cite_live_<payload>.<sig>) carrying key ID, label, scopes, rate limit, and expiration.",
    sampleBody: {
      label: "Peer Review App",
      scopes: ["citations:write", "citations:validate", "citations:convert"],
      rateLimitPerMin: 20,
      expiresInDays: 90,
    },
    responses: ["201 Created", "400", "401", "403"],
  },
  {
    method: "GET",
    path: "/api/v1/keys",
    auth: "Admin API Key",
    scope: "keys:admin",
    summary: "List environment-configured API keys",
    description:
      "Returns safe masked metadata for configured static keys and admin key status.",
    responses: ["200 OK", "401", "403"],
  },
  {
    method: "DELETE",
    path: "/api/v1/keys/{id}",
    auth: "Admin API Key",
    scope: "keys:admin",
    summary: "Revoke a client API key by ID",
    description:
      "Revokes the specified key ID in the running instance and provides the REVOKED_KEY_IDS env hint for persistent serverless revocation.",
    responses: ["200 OK", "400", "401", "403"],
  },
];

function methodColor(method: EndpointDoc["method"]) {
  switch (method) {
    case "GET":
      return "bg-emerald-100 text-emerald-800";
    case "POST":
      return "bg-aurora-soft text-aurora-ink";
    case "DELETE":
      return "bg-red-100 text-red-800";
  }
}

export function ApiDocsView() {
  const [baseUrl, setBaseUrl] = useState("http://localhost:3000");
  const [selectedIdx, setSelectedIdx] = useState(4);
  const [lang, setLang] = useState<"curl" | "js" | "python">("curl");
  const [apiKey, setApiKey] = useState("");
  const [bodyDraft, setBodyDraft] = useState(
    JSON.stringify(ENDPOINTS[4].sampleBody, null, 2)
  );
  const [testLoading, setTestLoading] = useState(false);
  const [testResponse, setTestResponse] = useState<{
    status: number;
    latencyMs: number;
    headers: Record<string, string>;
    body: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin);
    }
  }, []);

  const endpoint = ENDPOINTS[selectedIdx];

  function selectEndpoint(idx: number) {
    setSelectedIdx(idx);
    const ep = ENDPOINTS[idx];
    setBodyDraft(ep.sampleBody ? JSON.stringify(ep.sampleBody, null, 2) : "");
    setTestResponse(null);
  }

  function buildSnippet(): string {
    const keyPlaceholder = apiKey.trim() || "YOUR_BIBLOCITE_API_KEY";
    const fullUrl = `${baseUrl}${endpoint.path}`;
    const needsAuth = endpoint.auth !== "Public";
    const hasBody = endpoint.method === "POST" && Boolean(bodyDraft.trim());

    if (lang === "curl") {
      const lines = [`curl -X ${endpoint.method} "${fullUrl}"`];
      if (needsAuth) lines.push(`  -H "X-API-Key: ${keyPlaceholder}"`);
      if (hasBody) {
        lines.push(`  -H "Content-Type: application/json"`);
        lines.push(`  -d '${bodyDraft.replace(/\n\s*/g, " ")}'`);
      }
      return lines.join(" \\\n");
    }

    if (lang === "js") {
      const headerEntries: string[] = [];
      if (needsAuth)
        headerEntries.push(`    "X-API-Key": "${keyPlaceholder}"`);
      if (hasBody) headerEntries.push(`    "Content-Type": "application/json"`);
      return `const response = await fetch("${fullUrl}", {
  method: "${endpoint.method}",${
    headerEntries.length > 0
      ? `\n  headers: {\n${headerEntries.join(",\n")}\n  },`
      : ""
  }${hasBody ? `\n  body: JSON.stringify(${bodyDraft}),` : ""}
});

const data = await response.json();
console.log(response.status, data);`;
    }

    return `import requests

url = "${fullUrl}"
headers = {${needsAuth ? `\n    "X-API-Key": "${keyPlaceholder}",` : ""}${
      hasBody ? `\n    "Content-Type": "application/json",` : ""
    }
}
${
  hasBody
    ? `payload = ${bodyDraft.replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False")}\n\nresponse = requests.${endpoint.method.toLowerCase()}(url, headers=headers, json=payload)`
    : `response = requests.${endpoint.method.toLowerCase()}(url, headers=headers)`
}
print(response.status_code)
print(response.json())`;
  }

  async function runLiveTest() {
    setTestLoading(true);
    setTestResponse(null);
    const started = performance.now();
    try {
      const headers: Record<string, string> = {};
      if (apiKey.trim()) headers["X-API-Key"] = apiKey.trim();
      if (endpoint.method === "POST") {
        headers["Content-Type"] = "application/json";
      }

      const res = await fetch(endpoint.path, {
        method: endpoint.method,
        headers,
        body:
          endpoint.method === "POST" && bodyDraft.trim()
            ? bodyDraft
            : undefined,
      });

      const latencyMs = Math.round(performance.now() - started);
      const rawText = await res.text();
      let pretty = rawText;
      try {
        pretty = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        // leave raw
      }

      const interestingHeaders: Record<string, string> = {};
      [
        "x-request-id",
        "x-ratelimit-limit",
        "x-ratelimit-remaining",
        "retry-after",
        "content-type",
      ].forEach((h) => {
        const val = res.headers.get(h);
        if (val) interestingHeaders[h] = val;
      });

      setTestResponse({
        status: res.status,
        latencyMs,
        headers: interestingHeaders,
        body: pretty,
      });
    } catch (err) {
      setTestResponse({
        status: 0,
        latencyMs: Math.round(performance.now() - started),
        headers: {},
        body:
          err instanceof Error
            ? err.message
            : "Network error while sending request.",
      });
    } finally {
      setTestLoading(false);
    }
  }

  const snippet = buildSnippet();

  return (
    <div className="space-y-4">
      {/* Header Bento */}
      <section className="bento-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            REST API Documentation
          </h1>
          <p className="mt-1 text-sm text-ink-subtle">
            OpenAPI 3.1 endpoints for integrating BibloCite into external
            applications with structured API key authentication.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/api-keys" className="aurora-btn-secondary text-xs">
            Manage API Keys →
          </Link>
          <a
            href="/api/v1/openapi.json"
            download="biblocite-openapi.json"
            className="aurora-btn-primary text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>OpenAPI JSON</span>
          </a>
        </div>
      </section>

      {/* Summary Bento Tiles */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="bento-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
            Authentication
          </p>
          <p className="mt-1 font-mono text-xs font-medium text-ink">
            X-API-Key: cite_live_...
          </p>
          <p className="mt-0.5 font-mono text-xs text-ink-subtle">
            Authorization: Bearer ...
          </p>
        </div>
        <div className="bento-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
            Rate Limit Headers
          </p>
          <p className="mt-1 font-mono text-xs font-medium text-ink">
            X-RateLimit-Limit / Remaining
          </p>
          <p className="mt-0.5 font-mono text-xs text-ink-subtle">
            X-RateLimit-Reset / Retry-After
          </p>
        </div>
        <div className="bento-card p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
            Response Envelope
          </p>
          <p className="mt-1 font-mono text-xs font-medium text-ink">
            {"{ success, data | error, meta }"}
          </p>
          <p className="mt-0.5 text-xs text-ink-subtle">
            JSON UTF-8 · Standard HTTP codes
          </p>
        </div>
      </div>

      {/* Endpoint Explorer */}
      <div className="grid gap-4 lg:grid-cols-12">
        <aside className="min-w-0 space-y-1.5 lg:col-span-4">
          {ENDPOINTS.map((ep, idx) => {
            const active = idx === selectedIdx;
            return (
              <button
                key={`${ep.method}-${ep.path}`}
                type="button"
                onClick={() => selectEndpoint(idx)}
                className={`flex w-full items-center gap-2 rounded-2xl border px-3 py-2.5 text-left transition ${
                  active
                    ? "border-purple-300 bg-white shadow-sm"
                    : "border-white/90 bg-white/70 hover:bg-white/95"
                }`}
              >
                <span
                  className={`w-14 shrink-0 rounded-full py-0.5 text-center font-mono text-[10px] font-bold ${methodColor(ep.method)}`}
                >
                  {ep.method}
                </span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink">
                  {ep.path}
                </span>
                {ep.auth === "Public" ? (
                  <Unlock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-aurora-ink" />
                )}
              </button>
            );
          })}
        </aside>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          <div className="bento-card p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${methodColor(endpoint.method)}`}
              >
                {endpoint.method}
              </span>
              <code className="break-all font-mono text-sm font-semibold text-ink">
                {endpoint.path}
              </code>
              <span
                className={`ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  endpoint.auth === "Public"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-aurora-soft text-aurora-ink"
                }`}
              >
                {endpoint.auth === "Public" ? (
                  <Unlock className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                {endpoint.auth}
                {endpoint.scope ? ` · ${endpoint.scope}` : ""}
              </span>
            </div>

            <h2 className="mt-3 text-lg font-bold tracking-tight text-ink">
              {endpoint.summary}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {endpoint.description}
            </p>

            <div className="mt-3.5 flex flex-wrap gap-1.5">
              {endpoint.responses.map((code) => (
                <span
                  key={code}
                  className="rounded-full bg-gray-100 px-2.5 py-0.5 font-mono text-[11px] text-ink-muted"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          <div className="bento-card space-y-3.5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">Try It Live</h3>
              <span className="text-xs text-ink-subtle">
                Sends a real HTTP request to this server
              </span>
            </div>

            {endpoint.auth !== "Public" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  X-API-Key Header (leave blank to verify 401 protection)
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="cite_live_... or ADMIN_API_KEY"
                  className="aurora-input font-mono text-xs"
                />
              </div>
            )}

            {endpoint.method === "POST" && (
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  JSON Request Body
                </label>
                <textarea
                  rows={6}
                  value={bodyDraft}
                  onChange={(e) => setBodyDraft(e.target.value)}
                  className="aurora-input font-mono text-xs"
                />
              </div>
            )}

            <button
              type="button"
              onClick={runLiveTest}
              disabled={testLoading}
              className="aurora-btn-primary"
            >
              {testLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>
                    Send {endpoint.method} {endpoint.path}
                  </span>
                </>
              )}
            </button>

            {testResponse && (
              <div className="space-y-2 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                      testResponse.status >= 200 && testResponse.status < 300
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    HTTP {testResponse.status}
                  </span>
                  <span className="font-mono text-xs text-ink-subtle">
                    {testResponse.latencyMs}ms
                  </span>
                  {Object.entries(testResponse.headers).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-full bg-gray-100 px-2 py-0.5 font-mono text-[10px] text-ink-subtle"
                    >
                      {k}: {v}
                    </span>
                  ))}
                </div>
                <pre className="max-h-96 overflow-auto rounded-2xl bg-[#1E1B4B] p-4 font-mono text-xs leading-relaxed text-indigo-100">
                  {testResponse.body}
                </pre>
              </div>
            )}
          </div>

          <div className="bento-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-gray-200/70 px-4 py-2.5">
              <div className="flex gap-1">
                {(["curl", "js", "python"] as const).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setLang(item)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      lang === item
                        ? "bg-aurora-ink text-white"
                        : "text-ink-muted hover:bg-aurora-soft/60"
                    }`}
                  >
                    {item === "curl"
                      ? "cURL"
                      : item === "js"
                        ? "JavaScript"
                        : "Python"}
                  </button>
                ))}
              </div>
              <CopyButton text={snippet} label="Copy Code" />
            </div>
            <pre className="overflow-x-auto bg-[#1E1B4B] p-4 font-mono text-xs leading-relaxed text-indigo-100">
              {snippet}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
