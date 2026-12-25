# BibloCite — Academic Citation & Bibliography Generation Assistant

> **BTIN135: Introduction to Generative AI Applications — CIA-2/3 Project**
> Individual project built with Next.js (App Router, TypeScript), Tailwind CSS, **direct Google Gemini REST API integration**, **Crossref DOI metadata verification**, exported REST API endpoints, **structured API key authentication**, and interactive **OpenAPI 3.1 documentation**.

---

## Features

- **BibloCite Assistant (Floating Chat Drawer):** Multi-turn conversational AI citation assistant accessible from any page via **Ask Assistant**. Answers citation rules, compares styles, reviews your saved library context, and returns one-click copyable/savable citation cards + BibTeX.
- **Single Citation Generator (`/`):** Generate formatted reference entries, parenthetical & narrative in-text citations, BibTeX entries, extracted metadata, and completeness warnings from raw pasted text or structured fields. Includes optional one-click **DOI lookup** via Crossref REST API.
- **Batch Bibliography Builder (`/`):** Paste up to 25 sources (one per line) to produce a unified, sorted (alphabetical, numeric, or input order), deduplicated bibliography with `.txt` and `.bib` exports.
- **Citation Validator & Auto-Fixer (`/`):** Audit an existing citation against any style manual, detect formatting errors and missing fields, compute an accuracy score (0–100), and generate a corrected entry.
- **Multi-Style Converter (`/`):** Auto-detect a citation's source style and convert it simultaneously across up to 6 academic styles.
- **Reference Library (`/library`):** Save generated citations locally in the browser (`localStorage`), search/filter by style, and bulk export to `.txt`, `.md`, or `.bib`.
- **Exported REST API & OpenAPI 3.1 Spec (`/api/v1/*`):** Full machine-readable specification available at `/api/v1/openapi.json` (compatible with Postman, Swagger UI, and Insomnia), documented below.

### Supported Citation Styles
- **APA 7th Edition** (`apa7`)
- **MLA 9th Edition** (`mla9`)
- **IEEE Style** (`ieee`)
- **Chicago 17th — Author-Date** (`chicago17`)
- **Harvard Referencing** (`harvard`)
- **Vancouver Style** (`vancouver`)

---

## Two-Layer Security & API Key Architecture

1. **Upstream LLM Credential (`GEMINI_API_KEY`):**
   - Stored strictly server-side in `.env.local` (local dev) and Vercel Environment Variables (production).
   - Sent to Google's Gemini REST API via the `x-goog-api-key` header (never in URL query strings, never bundled into client JavaScript, never committed to Git).
2. **Downstream External Client API Keys (`cite_live_...`):**
   - All `/api/v1/citations/*`, `/api/v1/auth/verify`, and `/api/v1/keys*` endpoints strictly require authentication via either `X-API-Key: <key>` or `Authorization: Bearer <key>`.
   - Supports **stateless HMAC-SHA256 signed keys** (carrying key ID, label, scopes, rate limit, issued/expiry timestamps — zero database needed on Vercel free tier) and **static keys** configured via `APP_API_KEYS`.
   - Verified using **SHA-256 + timing-safe equality (`crypto.timingSafeEqual`)**.
   - Enforces **scope-based authorization** (`citations:write`, `citations:validate`, `citations:convert`, `keys:admin`), **expiration**, **revocation** (`REVOKED_KEY_IDS`), and **sliding-window rate limiting** returning `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` headers.

> **Security Hardening:** The web UI calls same-origin server routes (`/api/workspace/*`) protected by `X-BibloCite-UI` header checks, `Sec-Fetch-Site: cross-site` blocking, per-IP rate limiting, strict Zod schemas (`.strict()`), a 64 KB body limit, prompt-injection delimiters, HTML/URL output sanitization, and CSP/HSTS/X-Frame-Options headers. External applications must call `/api/v1/*` with a valid client API key.

---

## REST API Endpoints

| Method | Endpoint | Auth | Scope | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | — | Minimal service health & `aiReady` flag |
| `GET` | `/api/v1/styles` | Public | — | List all 6 supported citation styles & examples |
| `GET` | `/api/v1/openapi.json` | Public | — | Download OpenAPI 3.1.0 specification JSON |
| `GET` | `/api/v1/auth/verify` | API Key | Any | Verify API key & inspect metadata/quota |
| `POST` | `/api/v1/assistant/chat` | API Key | `citations:write` | Conversational AI citation & bibliography assistant |
| `POST` | `/api/v1/citations/generate` | API Key | `citations:write` | Generate a single formatted citation + BibTeX |
| `POST` | `/api/v1/citations/bibliography` | API Key | `citations:write` | Build a sorted, deduplicated bibliography (1–25 sources) |
| `POST` | `/api/v1/citations/validate` | API Key | `citations:validate` | Validate & fix an existing citation |
| `POST` | `/api/v1/citations/convert` | API Key | `citations:convert` | Convert a citation to 1–6 target styles |
| `GET` | `/api/v1/keys` | Admin Key | `keys:admin` | List static env-configured keys (masked) |
| `POST` | `/api/v1/keys` | Admin Key | `keys:admin` | Mint a new signed client API key |
| `DELETE` | `/api/v1/keys/{id}` | Admin Key | `keys:admin` | Revoke a client API key by ID |

### Quick `cURL` Example

```bash
curl -X POST "https://YOUR_DEPLOYMENT_URL/api/v1/citations/generate" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: cite_live_YOUR_KEY" \
  -d '{
    "style": "apa7",
    "rawInput": "Attention Is All You Need, Ashish Vaswani et al., NeurIPS 2017, pp. 5998-6008",
    "lookupDoi": true
  }'
```

### Standard Response Envelope

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "requestId": "req_a1b2c3d4e5f60708",
    "timestamp": "2026-12-25T10:00:00.000Z",
    "model": "gemini-3.8-flash",
    "latencyMs": 1420
  }
}
```

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your secrets:
   - `GEMINI_API_KEY` — free key from [Google AI Studio](https://aistudio.google.com/apikey)
   - `GEMINI_MODEL` — defaults to `gemini-3.5-flash-lite` (fallback: `gemini-3.6-flash`)
   - `ADMIN_API_KEY` — strong random string (generate with `node -e "console.log('cite_admin_' + require('crypto').randomBytes(24).toString('hex'))"`)
   - `API_KEY_SIGNING_SECRET` — strong random secret for HMAC-signed client API keys
3. **Run development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
4. **Typecheck & production build:**
   ```bash
   npm run typecheck
   npm run build
   ```

---

## Deploying to Vercel (Free Tier)

1. Push this project to your GitHub repository (never commit `.env` or `.env.local`).
2. Import the repository in **Vercel** (`New Project`).
3. In **Settings → Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (`gemini-3.5-flash-lite`)
   - `GEMINI_FALLBACK_MODEL` (`gemini-3.6-flash`)
   - `ADMIN_API_KEY`
   - `API_KEY_SIGNING_SECRET`
   - *(Optional)* `APP_API_KEYS` and `REVOKED_KEY_IDS`
4. Deploy. Verify `GET /api/v1/health` returns `"status": "ok"` and `"aiReady": true`.
5. Mint a scoped client API key using `POST /api/v1/keys` with your `ADMIN_API_KEY`:
   ```bash
   curl -X POST "https://YOUR_DEPLOYMENT_URL/api/v1/keys" \
     -H "Content-Type: application/json" \
     -H "X-API-Key: YOUR_ADMIN_API_KEY" \
     -d '{"label":"Faculty Evaluation","scopes":["citations:write","citations:validate","citations:convert"],"rateLimitPerMin":20,"expiresInDays":90}'
   ```

---

## Note on Serverless Limitations

- Sliding-window rate limit counters and runtime revocation entries live in serverless memory per instance. For persistent revocation across all cold starts on Vercel, add revoked key IDs to the `REVOKED_KEY_IDS` environment variable and redeploy.
- For a production multi-region deployment, `rateBuckets` and `runtimeRevokedIds` can be backed by Upstash Redis or Vercel KV.
