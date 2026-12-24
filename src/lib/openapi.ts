export function buildOpenApiSpec(baseUrl?: string) {
  const serverUrl =
    baseUrl || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return {
    openapi: "3.1.0",
    info: {
      title: "BibloCite — Academic Citation & Bibliography API",
      version: "1.0.0",
      description:
        "REST API for generating, batch-building, validating, and converting academic citations and bibliographies powered by the Google Gemini API. All `/api/v1/citations/*`, `/api/v1/auth/verify`, and `/api/v1/keys` endpoints require structured API key authentication.",
      contact: {
        name: "BTIN135 CIA-2/3 Project — BibloCite",
      },
    },
    servers: [
      {
        url: serverUrl,
        description: "Active deployment server",
      },
    ],
    tags: [
      { name: "System", description: "Public discovery and health endpoints" },
      {
        name: "Citations",
        description:
          "AI-powered citation generation, bibliography building, validation, and conversion",
      },
      {
        name: "Auth & Keys",
        description: "Structured API key verification and lifecycle management",
      },
    ],
    components: {
      securitySchemes: {
        ApiKeyHeader: {
          type: "apiKey",
          in: "header",
          name: "X-API-Key",
          description:
            "Pass your structured API key (e.g. `cite_live_...`) via the `X-API-Key` header.",
        },
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description:
            "Alternative header: `Authorization: Bearer cite_live_...`.",
        },
      },
      schemas: {
        CitationStyle: {
          type: "string",
          enum: ["apa7", "mla9", "ieee", "chicago17", "harvard", "vancouver"],
        },
        StructuredSource: {
          type: "object",
          properties: {
            sourceType: {
              type: "string",
              enum: [
                "auto",
                "journal_article",
                "book",
                "book_chapter",
                "conference_paper",
                "website",
                "thesis",
                "report",
                "preprint",
              ],
            },
            title: { type: "string" },
            authors: { type: "array", items: { type: "string" } },
            year: { type: "string" },
            journalOrVenue: { type: "string" },
            volume: { type: "string" },
            issue: { type: "string" },
            pages: { type: "string" },
            publisher: { type: "string" },
            doi: { type: "string" },
            url: { type: "string" },
            accessedDate: { type: "string" },
          },
        },
        ApiError: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            error: {
              type: "object",
              properties: {
                code: { type: "string", example: "MISSING_API_KEY" },
                message: { type: "string" },
                details: {},
              },
            },
            meta: {
              type: "object",
              properties: {
                requestId: { type: "string" },
                timestamp: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
    },
    paths: {
      "/api/v1/health": {
        get: {
          tags: ["System"],
          summary: "Health check and configuration status",
          description:
            "Public endpoint reporting API health, active Gemini model name, and whether Gemini and API key auth are configured (never exposes secrets).",
          responses: {
            "200": { description: "Service is healthy" },
          },
        },
      },
      "/api/v1/styles": {
        get: {
          tags: ["System"],
          summary: "List supported citation styles",
          description:
            "Returns metadata and example outputs for all 6 supported academic citation styles.",
          responses: {
            "200": { description: "Supported citation styles returned" },
          },
        },
      },
      "/api/v1/openapi.json": {
        get: {
          tags: ["System"],
          summary: "OpenAPI 3.1.0 specification JSON",
          responses: {
            "200": { description: "OpenAPI specification" },
          },
        },
      },
      "/api/v1/assistant/chat": {
        post: {
          tags: ["Citations"],
          summary: "Interactive AI citation & bibliography assistant",
          description:
            "Multi-turn conversational assistant powered by Google Gemini. Answers citation manual questions, audits saved library entries, explains style differences, and optionally returns a structured suggestedCitation with BibTeX. Requires scope `citations:write`.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["message"],
                  properties: {
                    message: { type: "string" },
                    style: { $ref: "#/components/schemas/CitationStyle" },
                    history: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          role: { type: "string", enum: ["user", "assistant"] },
                          content: { type: "string" },
                        },
                      },
                    },
                    libraryContext: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                },
                example: {
                  message: "How do I cite a YouTube video in APA 7th?",
                  style: "apa7",
                },
              },
            },
          },
          responses: {
            "200": { description: "Assistant reply returned" },
            "400": { description: "Invalid request payload" },
            "401": { description: "Unauthorized" },
            "403": { description: "Insufficient scope" },
            "429": { description: "Rate limit exceeded" },
            "503": { description: "Gemini API key not configured" },
          },
        },
      },
      "/api/v1/citations/generate": {
        post: {
          tags: ["Citations"],
          summary: "Generate a single academic citation",
          description:
            "Accepts raw text (messy reference, DOI, URL, metadata note) and/or structured source fields. Optionally enriches DOI metadata via Crossref before formatting with Gemini. Requires scope `citations:write`.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    style: { $ref: "#/components/schemas/CitationStyle" },
                    rawInput: { type: "string" },
                    source: { $ref: "#/components/schemas/StructuredSource" },
                    lookupDoi: { type: "boolean", default: true },
                  },
                },
                example: {
                  style: "apa7",
                  rawInput:
                    "Attention Is All You Need, Ashish Vaswani et al., NeurIPS 2017, pages 5998-6008",
                  lookupDoi: true,
                },
              },
            },
          },
          responses: {
            "200": { description: "Citation generated successfully" },
            "400": { description: "Invalid request payload" },
            "401": { description: "Missing, invalid, or expired API key" },
            "403": { description: "Revoked key or insufficient scope" },
            "429": { description: "Rate limit exceeded" },
            "503": { description: "Gemini API key not configured" },
          },
        },
      },
      "/api/v1/citations/bibliography": {
        post: {
          tags: ["Citations"],
          summary: "Generate a sorted, deduplicated bibliography",
          description:
            "Accepts 1 to 25 source strings, formats them consistently via Gemini, removes duplicates when enabled, sorts alphabetically or numerically, and returns both formatted bibliography text and BibTeX. Requires scope `citations:write`.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["sources"],
                  properties: {
                    style: { $ref: "#/components/schemas/CitationStyle" },
                    sources: {
                      type: "array",
                      minItems: 1,
                      maxItems: 25,
                      items: { type: "string" },
                    },
                    sortOrder: {
                      type: "string",
                      enum: ["alphabetical", "numeric", "input"],
                    },
                    deduplicate: { type: "boolean", default: true },
                  },
                },
                example: {
                  style: "ieee",
                  sortOrder: "numeric",
                  deduplicate: true,
                  sources: [
                    "Attention Is All You Need, Vaswani et al., NeurIPS 2017",
                    "Deep Residual Learning for Image Recognition, He et al., CVPR 2016",
                  ],
                },
              },
            },
          },
          responses: {
            "200": { description: "Bibliography generated successfully" },
            "400": { description: "Invalid request payload" },
            "401": { description: "Missing, invalid, or expired API key" },
            "403": { description: "Insufficient scope" },
            "429": { description: "Rate limit exceeded" },
          },
        },
      },
      "/api/v1/citations/validate": {
        post: {
          tags: ["Citations"],
          summary: "Validate and fix an existing citation",
          description:
            "Audits an existing citation against the selected style manual, detects formatting errors/missing fields, returns an accuracy score (0–100), corrected citation, and BibTeX. Requires scope `citations:validate`.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["citation"],
                  properties: {
                    citation: { type: "string" },
                    targetStyle: { $ref: "#/components/schemas/CitationStyle" },
                  },
                },
                example: {
                  citation:
                    "Vaswani A. (2017) Attention Is All You Need. NeurIPS 30, 5998-6008",
                  targetStyle: "apa7",
                },
              },
            },
          },
          responses: {
            "200": { description: "Validation report returned" },
            "401": { description: "Unauthorized" },
            "403": { description: "Insufficient scope" },
            "429": { description: "Rate limit exceeded" },
          },
        },
      },
      "/api/v1/citations/convert": {
        post: {
          tags: ["Citations"],
          summary: "Convert a citation across multiple styles",
          description:
            "Detects the source citation style, extracts structured metadata, and converts it into 1–6 target citation styles simultaneously. Requires scope `citations:convert`.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["citation", "targetStyles"],
                  properties: {
                    citation: { type: "string" },
                    sourceStyle: {
                      type: "string",
                      enum: [
                        "auto",
                        "apa7",
                        "mla9",
                        "ieee",
                        "chicago17",
                        "harvard",
                        "vancouver",
                      ],
                    },
                    targetStyles: {
                      type: "array",
                      minItems: 1,
                      maxItems: 6,
                      items: { $ref: "#/components/schemas/CitationStyle" },
                    },
                  },
                },
                example: {
                  citation:
                    '[1] A. Vaswani et al., "Attention is all you need," in Adv. Neural Inf. Process. Syst., vol. 30, 2017, pp. 5998–6008.',
                  sourceStyle: "ieee",
                  targetStyles: ["apa7", "mla9", "harvard"],
                },
              },
            },
          },
          responses: {
            "200": { description: "Converted citations returned" },
            "401": { description: "Unauthorized" },
            "403": { description: "Insufficient scope" },
            "429": { description: "Rate limit exceeded" },
          },
        },
      },
      "/api/v1/auth/verify": {
        get: {
          tags: ["Auth & Keys"],
          summary: "Verify an external API key",
          description:
            "Validates the provided API key and returns its safe metadata (id, label, masked prefix, scopes, expiration, and remaining rate limit quota).",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          responses: {
            "200": { description: "API key is valid" },
            "401": { description: "Missing, invalid, or expired API key" },
            "403": { description: "Revoked API key" },
          },
        },
      },
      "/api/v1/keys": {
        get: {
          tags: ["Auth & Keys"],
          summary: "List configured API keys (Admin)",
          description:
            "Requires scope `keys:admin` (e.g. `ADMIN_API_KEY`). Returns masked metadata for static environment-configured keys.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          responses: {
            "200": { description: "Metadata returned" },
            "401": { description: "Unauthorized" },
            "403": { description: "Requires keys:admin scope" },
          },
        },
        post: {
          tags: ["Auth & Keys"],
          summary: "Issue a new structured client API key (Admin)",
          description:
            "Requires scope `keys:admin`. Issues a stateless HMAC-SHA256 signed API key (`cite_live_<payload>.<sig>`) carrying ID, label, scopes, rate limit, and expiration. Shown once on creation.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["label"],
                  properties: {
                    label: { type: "string", example: "Faculty Evaluation App" },
                    scopes: {
                      type: "array",
                      items: {
                        type: "string",
                        enum: [
                          "citations:write",
                          "citations:validate",
                          "citations:convert",
                          "keys:admin",
                        ],
                      },
                    },
                    rateLimitPerMin: {
                      type: "integer",
                      minimum: 1,
                      maximum: 120,
                      default: 20,
                    },
                    expiresInDays: {
                      type: "integer",
                      minimum: 1,
                      maximum: 365,
                      default: 90,
                    },
                  },
                },
              },
            },
          },
          responses: {
            "201": { description: "API key issued" },
            "401": { description: "Unauthorized" },
            "403": { description: "Requires keys:admin scope" },
          },
        },
      },
      "/api/v1/keys/{id}": {
        delete: {
          tags: ["Auth & Keys"],
          summary: "Revoke a client API key by ID (Admin)",
          description:
            "Requires scope `keys:admin`. Marks the key ID as revoked in the running instance and returns the env var instruction (`REVOKED_KEY_IDS`) for persistent serverless revocation.",
          security: [{ ApiKeyHeader: [] }, { BearerAuth: [] }],
          parameters: [
            {
              name: "id",
              in: "path",
              required: true,
              schema: { type: "string" },
            },
          ],
          responses: {
            "200": { description: "Key revoked" },
            "401": { description: "Unauthorized" },
            "403": { description: "Requires keys:admin scope" },
          },
        },
      },
    },
  };
}
