"use client";

import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Shield,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ApiKeyScope } from "@/lib/types";
import { CopyButton } from "./CopyButton";

const ALL_SCOPES: Array<{ id: ApiKeyScope; label: string }> = [
  { id: "citations:write", label: "citations:write (generate & bibliography)" },
  { id: "citations:validate", label: "citations:validate" },
  { id: "citations:convert", label: "citations:convert" },
  { id: "keys:admin", label: "keys:admin (issue & revoke keys)" },
];

export function ApiKeysView() {
  const [verifyKeyInput, setVerifyKeyInput] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<string | null>(null);
  const [verifyOk, setVerifyOk] = useState<boolean | null>(null);

  const [adminKey, setAdminKey] = useState("");
  const [label, setLabel] = useState("");
  const [scopes, setScopes] = useState<ApiKeyScope[]>([
    "citations:write",
    "citations:validate",
    "citations:convert",
  ]);
  const [rateLimitPerMin, setRateLimitPerMin] = useState(20);
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [issueLoading, setIssueLoading] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issuedKey, setIssuedKey] = useState<{
    apiKey: string;
    metadata: Record<string, unknown>;
  } | null>(null);

  function toggleScope(scope: ApiKeyScope) {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setVerifyLoading(true);
    setVerifyResult(null);
    setVerifyOk(null);
    try {
      const res = await fetch("/api/v1/auth/verify", {
        headers: { "X-API-Key": verifyKeyInput.trim() },
      });
      const json = await res.json();
      setVerifyOk(res.ok && json.success);
      setVerifyResult(JSON.stringify(json, null, 2));
    } catch {
      setVerifyOk(false);
      setVerifyResult("Network error while verifying API key.");
    } finally {
      setVerifyLoading(false);
    }
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!adminKey.trim()) {
      setIssueError("Enter your ADMIN_API_KEY from .env.local or Vercel.");
      return;
    }
    if (scopes.length === 0) {
      setIssueError("Select at least one scope.");
      return;
    }
    setIssueLoading(true);
    setIssueError(null);
    setIssuedKey(null);
    try {
      const res = await fetch("/api/v1/keys", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": adminKey.trim(),
        },
        body: JSON.stringify({
          label: label.trim(),
          scopes,
          rateLimitPerMin,
          expiresInDays,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setIssueError(json?.error?.message || "Failed to issue API key.");
        return;
      }
      setIssuedKey({
        apiKey: json.data.apiKey,
        metadata: json.data.metadata,
      });
    } catch {
      setIssueError("Network error while issuing API key.");
    } finally {
      setIssueLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bento-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            API Key Management
          </h1>
          <p className="mt-1 text-sm text-ink-subtle">
            Two-layer protection: server-only LLM credential plus scoped,
            expiring, rate-limited client API keys.
          </p>
        </div>
        <Link href="/docs" className="aurora-btn-secondary text-xs">
          ← Back to API Docs
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="bento-card p-5">
          <div className="flex items-center gap-2 text-aurora-ink">
            <Shield className="h-5 w-5" />
            <h2 className="text-sm font-bold">
              Layer 1 — Upstream LLM Credential
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            <code className="rounded bg-aurora-soft px-1.5 py-0.5 font-mono text-aurora-ink">
              GEMINI_API_KEY
            </code>{" "}
            lives strictly in <code className="font-mono">.env.local</code> and
            Vercel Environment Variables — sent server-side via{" "}
            <code className="font-mono">x-goog-api-key</code> and never exposed
            to browsers.
          </p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center gap-2 text-aurora-ink">
            <Lock className="h-5 w-5" />
            <h2 className="text-sm font-bold">
              Layer 2 — External Client API Keys
            </h2>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            External apps calling <code className="font-mono">/api/v1/*</code>{" "}
            pass HMAC-SHA256 signed keys (
            <code className="font-mono">cite_live_...</code>) verified via
            timing-safe SHA-256 comparison with scopes, expiry, revocation, and
            rate limits.
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="bento-card space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-aurora-ink" />
            <h2 className="text-lg font-bold tracking-tight text-ink">
              Verify an API Key
            </h2>
          </div>
          <form onSubmit={handleVerify} className="space-y-3">
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={verifyKeyInput}
              onChange={(e) => setVerifyKeyInput(e.target.value)}
              placeholder="Paste cite_live_... or static API key"
              className="aurora-input font-mono text-xs"
            />
            <button
              type="submit"
              disabled={verifyLoading || !verifyKeyInput.trim()}
              className="aurora-btn-secondary w-full"
            >
              {verifyLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Verify Key</span>
            </button>
          </form>

          {verifyResult && (
            <div className="space-y-1.5">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  verifyOk
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {verifyOk ? "Valid API Key" : "Rejected"}
              </span>
              <pre className="max-h-72 overflow-auto rounded-2xl bg-[#1E1B4B] p-3.5 font-mono text-[11px] leading-relaxed text-indigo-100">
                {verifyResult}
              </pre>
            </div>
          )}
        </div>

        <div className="bento-card space-y-4 p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-aurora-ink" />
            <h2 className="text-lg font-bold tracking-tight text-ink">
              Issue Client API Key (Admin)
            </h2>
          </div>

          <form onSubmit={handleIssue} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Admin API Key
              </label>
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                placeholder="ADMIN_API_KEY"
                className="aurora-input font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Application Label
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Faculty Demo Client"
                className="aurora-input"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink-muted">
                Scopes
              </label>
              <div className="space-y-1.5">
                {ALL_SCOPES.map((s) => (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-2 text-xs text-ink-muted"
                  >
                    <input
                      type="checkbox"
                      checked={scopes.includes(s.id)}
                      onChange={() => toggleScope(s.id)}
                      className="rounded border-gray-300 text-aurora-violet focus:ring-aurora-violet"
                    />
                    <span className="font-mono text-[11px]">{s.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Rate Limit (req/min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={rateLimitPerMin}
                  onChange={(e) =>
                    setRateLimitPerMin(Number(e.target.value) || 20)
                  }
                  className="aurora-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Expires (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(e) =>
                    setExpiresInDays(Number(e.target.value) || 90)
                  }
                  className="aurora-input"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={issueLoading || !label.trim()}
              className="aurora-btn-primary w-full"
            >
              {issueLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Mint Signed API Key</span>
            </button>
          </form>

          {issueError && (
            <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{issueError}</span>
            </div>
          )}

          {issuedKey && (
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-900">
                  API Key Issued — Copy Now
                </span>
                <CopyButton text={issuedKey.apiKey} label="Copy Key" />
              </div>
              <p className="break-all rounded-xl bg-[#1E1B4B] p-2.5 font-mono text-[11px] text-emerald-300">
                {issuedKey.apiKey}
              </p>
              <p className="text-[11px] text-emerald-800">
                Key ID:{" "}
                <code className="font-mono font-semibold">
                  {String(issuedKey.metadata.id ?? "")}
                </code>{" "}
                · Expires: {String(issuedKey.metadata.expiresAt ?? "")}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
