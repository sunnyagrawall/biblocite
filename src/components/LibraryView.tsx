"use client";

import { BookMarked, Download, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  clearLibrary,
  downloadTextFile,
  LIBRARY_UPDATED_EVENT,
  loadLibrary,
  removeFromLibrary,
} from "@/lib/library-storage";
import { CITATION_STYLES } from "@/lib/styles";
import type { CitationStyleId, SavedReferenceItem } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { StyleBadge } from "./StyleBadge";

export function LibraryView() {
  const [items, setItems] = useState<SavedReferenceItem[]>([]);
  const [query, setQuery] = useState("");
  const [styleFilter, setStyleFilter] = useState<CitationStyleId | "all">(
    "all"
  );

  useEffect(() => {
    const syncItems = () => setItems(loadLibrary());
    syncItems();
    window.addEventListener(LIBRARY_UPDATED_EVENT, syncItems);
    window.addEventListener("storage", syncItems);
    return () => {
      window.removeEventListener(LIBRARY_UPDATED_EVENT, syncItems);
      window.removeEventListener("storage", syncItems);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesStyle = styleFilter === "all" || item.style === styleFilter;
      if (!matchesStyle) return false;
      if (!q) return true;
      return (
        item.formattedCitation.toLowerCase().includes(q) ||
        item.metadata?.title?.toLowerCase().includes(q) ||
        item.metadata?.authors?.some((a) => a.toLowerCase().includes(q)) ||
        item.metadata?.year?.toLowerCase().includes(q)
      );
    });
  }, [items, query, styleFilter]);

  const combinedText = filtered.map((i) => i.formattedCitation).join("\n\n");
  const combinedMarkdown = [
    "# References",
    "",
    ...filtered.map((i) => `- ${i.formattedCitation}`),
  ].join("\n");
  const combinedBibtex = filtered.map((i) => i.bibtex).join("\n\n");

  function handleRemove(id: string) {
    setItems(removeFromLibrary(id));
  }

  function handleClear() {
    if (typeof window !== "undefined") {
      const confirmed = window.confirm(
        "Remove all saved citations from your local browser library?"
      );
      if (!confirmed) return;
    }
    clearLibrary();
    setItems([]);
  }

  return (
    <div className="space-y-4">
      <div className="bento-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            Saved Library
          </h1>
          <p className="mt-0.5 text-sm text-ink-subtle">
            {items.length} {items.length === 1 ? "citation" : "citations"} saved
            locally in this browser.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={combinedText} label="Copy All" />
            <button
              type="button"
              onClick={() =>
                downloadTextFile("biblocite-references.txt", combinedText)
              }
              className="aurora-btn-secondary px-3 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.txt</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  "biblocite-references.md",
                  combinedMarkdown,
                  "text/markdown;charset=utf-8"
                )
              }
              className="aurora-btn-secondary px-3 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>.md</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile("biblocite-references.bib", combinedBibtex)
              }
              className="aurora-btn-primary px-3.5 py-1.5 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export .bib</span>
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="bento-card flex flex-col gap-3 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, author, or year..."
              className="aurora-input rounded-full pl-10"
            />
          </div>
          <select
            value={styleFilter}
            onChange={(e) =>
              setStyleFilter(e.target.value as CitationStyleId | "all")
            }
            className="aurora-input rounded-full sm:w-52"
          >
            <option value="all">All Styles ({items.length})</option>
            {CITATION_STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {items.length === 0 ? (
        <div className="bento-card flex flex-col items-center justify-center px-6 py-16 text-center">
          <span
            className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{
              backgroundImage: "linear-gradient(135deg, #7C3AED, #0EA5E9)",
            }}
          >
            <BookMarked className="h-6 w-6" />
          </span>
          <h2 className="text-xl font-bold tracking-tight text-ink">
            No saved references yet
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-ink-subtle">
            Generate citations in the Studio and click{" "}
            <strong className="text-ink">Save</strong> to build and export your
            bibliography here.
          </p>
          <Link href="/" className="aurora-btn-primary mt-5">
            Open Citation Studio
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bento-card p-10 text-center text-sm text-ink-subtle">
          No saved references match your current search or filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div key={item.id} className="bento-card p-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-subtle">
                  <StyleBadge style={item.style} />
                  {item.metadata?.year && <span>{item.metadata.year}</span>}
                  <span>· In-text: {item.inTextParenthetical}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CopyButton text={item.formattedCitation} label="Copy" />
                  <CopyButton text={item.bibtex} label="BibTeX" />
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    aria-label="Remove reference"
                    className="inline-flex items-center rounded-full border border-gray-200 bg-white p-1.5 text-ink-subtle transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="hanging-indent text-[15px] leading-relaxed text-ink">
                {item.formattedCitation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
