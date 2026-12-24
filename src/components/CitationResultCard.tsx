"use client";

import {
  AlertTriangle,
  BookmarkCheck,
  BookmarkPlus,
  FileCode2,
} from "lucide-react";
import { useState } from "react";
import type { CitationResult } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { StyleBadge } from "./StyleBadge";

interface CitationResultCardProps {
  result: CitationResult;
  onSave?: (result: CitationResult) => void;
  saved?: boolean;
  metaInfo?: { model?: string; latencyMs?: number };
}

export function CitationResultCard({
  result,
  onSave,
  saved = false,
  metaInfo,
}: CitationResultCardProps) {
  const [showBibtex, setShowBibtex] = useState(false);

  return (
    <div className="bento-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <StyleBadge style={result.style} />
          <span className="text-xs font-medium text-ink-subtle">
            Completeness {result.completenessScore}%
          </span>
          {metaInfo?.latencyMs ? (
            <span className="rounded-full bg-gray-100 px-2 py-0.5 font-mono text-[10px] text-ink-subtle">
              {metaInfo.latencyMs}ms
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton text={result.formattedCitation} label="Copy" />
          <CopyButton text={result.bibtex} label="BibTeX" />
          {onSave && (
            <button
              type="button"
              onClick={() => onSave(result)}
              disabled={saved}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                saved
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "text-white shadow-sm hover:opacity-95"
              }`}
              style={
                !saved
                  ? {
                      backgroundImage:
                        "linear-gradient(135deg, #7C3AED, #6366F1)",
                    }
                  : undefined
              }
            >
              {saved ? (
                <BookmarkCheck className="h-3.5 w-3.5" />
              ) : (
                <BookmarkPlus className="h-3.5 w-3.5" />
              )}
              <span>{saved ? "Saved" : "Save"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <p className="hanging-indent rounded-2xl bg-white/95 p-4 text-[15px] leading-relaxed text-ink ring-1 ring-gray-100">
          {result.formattedCitation}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-white/75 p-3.5 ring-1 ring-gray-100">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                In-Text
              </span>
              <CopyButton text={result.inTextParenthetical} label="Copy" />
            </div>
            <p className="text-sm font-medium text-ink">
              {result.inTextParenthetical}
            </p>
          </div>
          <div className="rounded-2xl bg-white/75 p-3.5 ring-1 ring-gray-100">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Narrative
              </span>
              <CopyButton text={result.inTextNarrative} label="Copy" />
            </div>
            <p className="text-sm font-medium text-ink">
              {result.inTextNarrative}
            </p>
          </div>
        </div>

        {result.warnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Notes</span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-900/80">
              {result.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setShowBibtex((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-aurora-ink hover:underline"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>{showBibtex ? "Hide BibTeX" : "View BibTeX"}</span>
          </button>
          {showBibtex && (
            <pre className="mt-2.5 overflow-x-auto rounded-2xl bg-[#1E1B4B] p-4 font-mono text-xs leading-relaxed text-indigo-100">
              {result.bibtex}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
