"use client";

import {
  AlertCircle,
  ArrowRight,
  ArrowRightLeft,
  BookmarkPlus,
  CheckCircle2,
  Download,
  ListOrdered,
  Loader2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  addToLibrary,
  downloadTextFile,
  LIBRARY_UPDATED_EVENT,
  loadLibrary,
} from "@/lib/library-storage";
import { CITATION_STYLES, SOURCE_TYPE_OPTIONS } from "@/lib/styles";
import type {
  BibliographyResult,
  CitationConversionResult,
  CitationResult,
  CitationStyleId,
  CitationValidationResult,
  SourceType,
} from "@/lib/types";
import { CitationResultCard } from "./CitationResultCard";
import { CopyButton } from "./CopyButton";
import { StyleBadge } from "./StyleBadge";

type StudioTab = "generate" | "bibliography" | "validate" | "convert";

const SAMPLE_SINGLE =
  "Attention Is All You Need. Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Lukasz Kaiser, Illia Polosukhin. Advances in Neural Information Processing Systems (NeurIPS), vol. 30, 2017, pp. 5998-6008.";

const SAMPLE_BATCH = [
  "Attention Is All You Need, Vaswani et al., NeurIPS 2017, pp. 5998-6008",
  "Deep Residual Learning for Image Recognition, Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun, CVPR 2016, pp. 770-778, doi: 10.1109/CVPR.2016.90",
  "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding, Jacob Devlin et al., NAACL 2019, pp. 4171-4186",
].join("\n");

const SAMPLE_VALIDATE =
  "Vaswani A. (2017) Attention Is All You Need. NeurIPS 30, 5998-6008";

const SAMPLE_CONVERT =
  '[1] A. Vaswani et al., "Attention is all you need," in Adv. Neural Inf. Process. Syst., vol. 30, 2017, pp. 5998–6008.';

export function StudioWorkspace() {
  const [tab, setTab] = useState<StudioTab>("generate");
  const [style, setStyle] = useState<CitationStyleId>("apa7");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [libraryCount, setLibraryCount] = useState(0);
  const [metaInfo, setMetaInfo] = useState<{
    model?: string;
    latencyMs?: number;
  }>({});

  // Single citation state
  const [showManual, setShowManual] = useState(false);
  const [rawInput, setRawInput] = useState("");
  const [doiInput, setDoiInput] = useState("");
  const [doiLoading, setDoiLoading] = useState(false);
  const [doiMessage, setDoiMessage] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<SourceType>("auto");
  const [title, setTitle] = useState("");
  const [authors, setAuthors] = useState("");
  const [year, setYear] = useState("");
  const [journalOrVenue, setJournalOrVenue] = useState("");
  const [volume, setVolume] = useState("");
  const [issue, setIssue] = useState("");
  const [pages, setPages] = useState("");
  const [publisher, setPublisher] = useState("");
  const [url, setUrl] = useState("");
  const [singleResult, setSingleResult] = useState<CitationResult | null>(null);

  // Batch bibliography state
  const [batchText, setBatchText] = useState("");
  const [sortOrder, setSortOrder] = useState<
    "alphabetical" | "numeric" | "input"
  >("alphabetical");
  const [deduplicate, setDeduplicate] = useState(true);
  const [bibResult, setBibResult] = useState<BibliographyResult | null>(null);

  // Validate state
  const [validateInput, setValidateInput] = useState("");
  const [validationResult, setValidationResult] =
    useState<CitationValidationResult | null>(null);

  // Convert state
  const [convertInput, setConvertInput] = useState("");
  const [sourceStyle, setSourceStyle] = useState<CitationStyleId | "auto">(
    "auto"
  );
  const [targetStyles, setTargetStyles] = useState<CitationStyleId[]>([
    "apa7",
    "mla9",
    "harvard",
  ]);
  const [convertResult, setConvertResult] =
    useState<CitationConversionResult | null>(null);

  useEffect(() => {
    const syncCount = () => setLibraryCount(loadLibrary().length);
    syncCount();
    window.addEventListener(LIBRARY_UPDATED_EVENT, syncCount);
    window.addEventListener("storage", syncCount);
    return () => {
      window.removeEventListener(LIBRARY_UPDATED_EVENT, syncCount);
      window.removeEventListener("storage", syncCount);
    };
  }, []);

  const activeStyleInfo =
    CITATION_STYLES.find((s) => s.id === style) ?? CITATION_STYLES[0];

  function handleSave(item: CitationResult) {
    const next = addToLibrary(item, [item.style]);
    setLibraryCount(next.length);
    setSavedIds((prev) => new Set(prev).add(item.id));
  }

  function handleSaveAll(items: CitationResult[]) {
    let latest = loadLibrary();
    items.forEach((item) => {
      latest = addToLibrary(item, ["bibliography", item.style]);
    });
    setLibraryCount(latest.length);
    setSavedIds((prev) => {
      const next = new Set(prev);
      items.forEach((i) => next.add(i.id));
      return next;
    });
  }

  async function handleDoiLookup() {
    if (!doiInput.trim()) return;
    setDoiLoading(true);
    setDoiMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/workspace/doi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify({ doi: doiInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setDoiMessage(json?.error?.message || "DOI lookup failed.");
        return;
      }
      const m = json.data.metadata;
      setShowManual(true);
      setSourceType(m.sourceType || "auto");
      setTitle(m.title || "");
      setAuthors(Array.isArray(m.authors) ? m.authors.join(", ") : "");
      setYear(m.year || "");
      setJournalOrVenue(m.journalOrVenue || "");
      setVolume(m.volume || "");
      setIssue(m.issue || "");
      setPages(m.pages || "");
      setPublisher(m.publisher || "");
      setUrl(m.url || "");
      setDoiInput(m.doi || doiInput.trim());
      setDoiMessage("Metadata auto-filled from DOI.");
    } catch {
      setDoiMessage("Network error while looking up DOI.");
    } finally {
      setDoiLoading(false);
    }
  }

  async function handleGenerateSingle(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSingleResult(null);
    try {
      const payload = !showManual
        ? { style, rawInput: rawInput.trim(), lookupDoi: true }
        : {
            style,
            lookupDoi: Boolean(doiInput.trim()),
            source: {
              sourceType,
              title: title.trim() || undefined,
              authors: authors
                .split(",")
                .map((a) => a.trim())
                .filter(Boolean),
              year: year.trim() || undefined,
              journalOrVenue: journalOrVenue.trim() || undefined,
              volume: volume.trim() || undefined,
              issue: issue.trim() || undefined,
              pages: pages.trim() || undefined,
              publisher: publisher.trim() || undefined,
              doi: doiInput.trim() || undefined,
              url: url.trim() || undefined,
            },
          };

      const res = await fetch("/api/workspace/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Failed to generate citation.");
        return;
      }
      setSingleResult(json.data);
      setMetaInfo({
        model: json.meta?.model,
        latencyMs: json.meta?.latencyMs,
      });
    } catch {
      setError("Network error while contacting the citation server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateBatch(e: React.FormEvent) {
    e.preventDefault();
    const sources = batchText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length >= 3);

    if (sources.length === 0) {
      setError("Enter at least one source (one per line).");
      return;
    }

    setLoading(true);
    setError(null);
    setBibResult(null);
    try {
      const res = await fetch("/api/workspace/bibliography", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify({
          style,
          sources: sources.slice(0, 25),
          sortOrder,
          deduplicate,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Failed to build bibliography.");
        return;
      }
      setBibResult(json.data);
      setMetaInfo({
        model: json.meta?.model,
        latencyMs: json.meta?.latencyMs,
      });
    } catch {
      setError("Network error while contacting the citation server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleValidate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setValidationResult(null);
    try {
      const res = await fetch("/api/workspace/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify({
          citation: validateInput.trim(),
          targetStyle: style,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Failed to validate citation.");
        return;
      }
      setValidationResult(json.data);
      setMetaInfo({
        model: json.meta?.model,
        latencyMs: json.meta?.latencyMs,
      });
    } catch {
      setError("Network error while contacting the citation server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    if (targetStyles.length === 0) {
      setError("Select at least one target citation style.");
      return;
    }
    setLoading(true);
    setError(null);
    setConvertResult(null);
    try {
      const res = await fetch("/api/workspace/convert", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify({
          citation: convertInput.trim(),
          sourceStyle,
          targetStyles,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json?.error?.message || "Failed to convert citation.");
        return;
      }
      setConvertResult(json.data);
      setMetaInfo({
        model: json.meta?.model,
        latencyMs: json.meta?.latencyMs,
      });
    } catch {
      setError("Network error while contacting the citation server.");
    } finally {
      setLoading(false);
    }
  }

  function toggleTargetStyle(id: CitationStyleId) {
    setTargetStyles((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const hasResult =
    (tab === "generate" && singleResult) ||
    (tab === "bibliography" && bibResult) ||
    (tab === "validate" && validationResult) ||
    (tab === "convert" && convertResult);

  const modes: Array<{
    id: StudioTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "generate", label: "Single", icon: Sparkles },
    { id: "bibliography", label: "Batch", icon: ListOrdered },
    { id: "validate", label: "Check", icon: ShieldCheck },
    { id: "convert", label: "Convert", icon: ArrowRightLeft },
  ];

  return (
    <div className="min-w-0 space-y-4">
      {/* TOP BENTO ROW: Main Action Card (8) + Style Picker Tile (4) */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* MAIN WIDE CITATION TILE */}
        <section className="bento-card min-w-0 p-4 sm:p-7 lg:col-span-8">
          <div className="mb-5 space-y-1">
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-3xl">
              Instant Academic Citations
            </h1>
            <p className="text-sm text-ink-subtle">
              Drop a paper title, link, or DOI — get clean references, in-text
              citations, and BibTeX.
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2 sm:items-center">
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {modes.map(({ id, label, icon: Icon }) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setTab(id);
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 ${
                      active
                        ? "bg-aurora-soft text-aurora-ink"
                        : "bg-gray-100/90 text-ink-muted hover:bg-gray-200/70 hover:text-ink"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {tab === "generate" && (
              <button
                type="button"
                onClick={() => setShowManual((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-ink-subtle transition hover:bg-aurora-soft/60 hover:text-aurora-ink"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{showManual ? "Quick paste" : "Manual fields"}</span>
              </button>
            )}
          </div>

          {/* TAB 1: SINGLE CITATION */}
          {tab === "generate" && (
            <form onSubmit={handleGenerateSingle} className="space-y-3.5">
              {!showManual ? (
                <textarea
                  rows={4}
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                  placeholder="Paste a paper title, rough citation, website link, or DOI (e.g. 10.1109/CVPR.2016.90)..."
                  className="aurora-input resize-y py-3.5"
                />
              ) : (
                <div className="space-y-3">
                  {/* Inline DOI Lookup */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={doiInput}
                      onChange={(e) => setDoiInput(e.target.value)}
                      placeholder="DOI (e.g. 10.1109/CVPR.2016.90)"
                      className="aurora-input min-w-0 flex-1"
                    />
                    <button
                      type="button"
                      onClick={handleDoiLookup}
                      disabled={doiLoading || !doiInput.trim()}
                      className="aurora-btn-secondary shrink-0 text-xs"
                    >
                      {doiLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Search className="h-3.5 w-3.5" />
                      )}
                      <span>Lookup DOI</span>
                    </button>
                  </div>
                  {doiMessage && (
                    <p className="text-xs font-medium text-aurora-ink">
                      {doiMessage}
                    </p>
                  )}

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <select
                      value={sourceType}
                      onChange={(e) =>
                        setSourceType(e.target.value as SourceType)
                      }
                      className="aurora-input"
                    >
                      {SOURCE_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      placeholder="Year (e.g. 2024)"
                      className="aurora-input"
                    />
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Title"
                      className="aurora-input sm:col-span-2"
                    />
                    <input
                      type="text"
                      value={authors}
                      onChange={(e) => setAuthors(e.target.value)}
                      placeholder="Authors (comma-separated)"
                      className="aurora-input sm:col-span-2"
                    />
                    <input
                      type="text"
                      value={journalOrVenue}
                      onChange={(e) => setJournalOrVenue(e.target.value)}
                      placeholder="Journal / Conference"
                      className="aurora-input"
                    />
                    <input
                      type="text"
                      value={publisher}
                      onChange={(e) => setPublisher(e.target.value)}
                      placeholder="Publisher"
                      className="aurora-input"
                    />
                    <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                      <input
                        type="text"
                        value={volume}
                        onChange={(e) => setVolume(e.target.value)}
                        placeholder="Vol."
                        className="aurora-input"
                      />
                      <input
                        type="text"
                        value={issue}
                        onChange={(e) => setIssue(e.target.value)}
                        placeholder="Issue"
                        className="aurora-input"
                      />
                      <input
                        type="text"
                        value={pages}
                        onChange={(e) => setPages(e.target.value)}
                        placeholder="Pages"
                        className="aurora-input"
                      />
                    </div>
                    <input
                      type="text"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="URL (https://...)"
                      className="aurora-input sm:col-span-2"
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setShowManual(false);
                    setRawInput(SAMPLE_SINGLE);
                  }}
                  className="text-xs font-medium text-ink-subtle transition hover:text-aurora-ink"
                >
                  Try sample paper
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="aurora-btn-primary w-full sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Formatting...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Cite Now</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: BATCH BIBLIOGRAPHY */}
          {tab === "bibliography" && (
            <form onSubmit={handleGenerateBatch} className="space-y-3.5">
              <textarea
                rows={5}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder="Paste one source per line (up to 25 sources)..."
                className="aurora-input resize-y"
              />
              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <select
                    value={sortOrder}
                    onChange={(e) =>
                      setSortOrder(
                        e.target.value as "alphabetical" | "numeric" | "input"
                      )
                    }
                    className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-ink focus:border-aurora-violet focus:outline-none"
                  >
                    <option value="alphabetical">A → Z</option>
                    <option value="numeric">1, 2, 3</option>
                    <option value="input">Input Order</option>
                  </select>
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={deduplicate}
                      onChange={(e) => setDeduplicate(e.target.checked)}
                      className="rounded border-gray-300 text-aurora-violet focus:ring-aurora-violet"
                    />
                    <span>Deduplicate</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setBatchText(SAMPLE_BATCH)}
                    className="font-medium text-ink-subtle hover:text-aurora-ink"
                  >
                    Sample list
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="aurora-btn-primary w-full sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Building...</span>
                    </>
                  ) : (
                    <>
                      <ListOrdered className="h-4 w-4" />
                      <span>Build List</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: CHECK & FIX */}
          {tab === "validate" && (
            <form onSubmit={handleValidate} className="space-y-3.5">
              <textarea
                rows={4}
                value={validateInput}
                onChange={(e) => setValidateInput(e.target.value)}
                placeholder={`Paste a citation to check against ${activeStyleInfo.name}...`}
                className="aurora-input resize-y"
              />
              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setValidateInput(SAMPLE_VALIDATE)}
                  className="text-xs font-medium text-ink-subtle hover:text-aurora-ink"
                >
                  Try flawed citation
                </button>
                <button
                  type="submit"
                  disabled={loading || validateInput.trim().length < 5}
                  className="aurora-btn-primary w-full sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" />
                      <span>Check &amp; Fix</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 4: CONVERT STYLE */}
          {tab === "convert" && (
            <form onSubmit={handleConvert} className="space-y-3.5">
              <textarea
                rows={3}
                value={convertInput}
                onChange={(e) => setConvertInput(e.target.value)}
                placeholder="Paste any IEEE, APA, MLA, Chicago, Harvard, or Vancouver citation..."
                className="aurora-input resize-y"
              />
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <span className="text-xs font-medium text-ink-subtle">From:</span>
                <select
                  value={sourceStyle}
                  onChange={(e) =>
                    setSourceStyle(e.target.value as CitationStyleId | "auto")
                  }
                  className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-ink"
                >
                  <option value="auto">Auto-detect</option>
                  {CITATION_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shortName}
                    </option>
                  ))}
                </select>
                <span className="text-xs font-medium text-ink-subtle sm:ml-1">
                  To:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CITATION_STYLES.map((s) => {
                    const selected = targetStyles.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleTargetStyle(s.id)}
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                          selected
                            ? "bg-aurora-ink text-white"
                            : "bg-gray-100 text-ink-muted hover:bg-aurora-soft"
                        }`}
                      >
                        {s.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setConvertInput(SAMPLE_CONVERT)}
                  className="text-xs font-medium text-ink-subtle hover:text-aurora-ink"
                >
                  Try IEEE sample
                </button>
                <button
                  type="submit"
                  disabled={loading || convertInput.trim().length < 5}
                  className="aurora-btn-primary w-full sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Converting...</span>
                    </>
                  ) : (
                    <>
                      <ArrowRightLeft className="h-4 w-4" />
                      <span>Convert</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* SIDE STYLE PICKER BENTO TILE */}
        <aside className="bento-card flex min-w-0 flex-col justify-between gap-4 p-4 sm:p-5 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                Citation Style
              </span>
              <span className="text-xs font-semibold text-aurora-ink">
                {activeStyleInfo.shortName}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {CITATION_STYLES.map((s) => {
                const selected = tab === "convert"
                  ? targetStyles.includes(s.id)
                  : style === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() =>
                      tab === "convert"
                        ? toggleTargetStyle(s.id)
                        : setStyle(s.id)
                    }
                    className={`rounded-2xl px-3 py-3 text-center text-xs font-semibold transition ${
                      selected
                        ? "bg-aurora-ink text-white shadow-sm"
                        : "border border-gray-200/80 bg-white/90 text-ink-muted hover:border-purple-200 hover:bg-aurora-soft/60 hover:text-aurora-ink"
                    }`}
                  >
                    {s.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-white/75 p-3.5 text-xs ring-1 ring-gray-100">
            <p className="font-semibold text-ink">{activeStyleInfo.name}</p>
            <p className="mt-0.5 text-ink-subtle">
              {activeStyleInfo.discipline}
            </p>
            <p className="mt-1.5 font-serif text-ink-muted">
              e.g. {activeStyleInfo.inTextExample}
            </p>
          </div>
        </aside>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800 backdrop-blur">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Couldn&apos;t complete that request</p>
            <p className="mt-0.5 text-xs text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* BOTTOM BENTO ROW: Output (8) + Saved Library Indigo Tile (4) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          {/* Generated Single Result */}
          {tab === "generate" && singleResult && (
            <CitationResultCard
              result={singleResult}
              onSave={handleSave}
              saved={savedIds.has(singleResult.id)}
              metaInfo={metaInfo}
            />
          )}

          {/* Batch Bibliography Result */}
          {tab === "bibliography" && bibResult && (
            <div className="bento-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StyleBadge style={bibResult.style} />
                  <span className="text-xs font-medium text-ink-subtle">
                    {bibResult.totalGenerated} entries
                    {bibResult.duplicatesRemoved > 0
                      ? ` · ${bibResult.duplicatesRemoved} duplicates removed`
                      : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <CopyButton
                    text={bibResult.formattedBibliography}
                    label="Copy All"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `bibliography-${bibResult.style}.txt`,
                        bibResult.formattedBibliography
                      )
                    }
                    className="aurora-btn-secondary px-3 py-1 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.txt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `bibliography-${bibResult.style}.bib`,
                        bibResult.bibtexCollection
                      )
                    }
                    className="aurora-btn-secondary px-3 py-1 text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>.bib</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveAll(bibResult.entries)}
                    className="aurora-btn-primary px-3 py-1 text-xs"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    <span>Save All</span>
                  </button>
                </div>
              </div>
              <div className="space-y-3 p-5">
                {bibResult.entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-white/90 p-4 ring-1 ring-gray-100"
                  >
                    <p className="hanging-indent text-sm leading-relaxed text-ink">
                      {entry.formattedCitation}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-subtle">
                      <span>In-text: {entry.inTextParenthetical}</span>
                      <CopyButton text={entry.formattedCitation} label="Copy" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Validation Result */}
          {tab === "validate" && validationResult && (
            <div className="bento-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/70 px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      validationResult.isValid
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {validationResult.accuracyScore}/100
                  </span>
                  <span className="text-xs text-ink-subtle">
                    Detected: {validationResult.detectedStyle}
                  </span>
                </div>
                <CopyButton
                  text={validationResult.correctedCitation}
                  label="Copy Fixed"
                />
              </div>
              <div className="space-y-4 p-5">
                <p className="text-xs text-ink-muted">
                  {validationResult.summary}
                </p>
                <p className="hanging-indent rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm leading-relaxed text-ink">
                  {validationResult.correctedCitation}
                </p>
                {validationResult.issues.length > 0 && (
                  <div className="space-y-2">
                    {validationResult.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-white/90 p-3.5 text-xs ring-1 ring-gray-100"
                      >
                        <div className="mb-1 flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              issue.severity === "error"
                                ? "bg-red-100 text-red-700"
                                : issue.severity === "warning"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {issue.severity}
                          </span>
                          <span className="font-semibold capitalize text-ink">
                            {issue.field}
                          </span>
                        </div>
                        <p className="text-ink-muted">{issue.message}</p>
                        <p className="mt-1 font-medium text-aurora-ink">
                          Fix: {issue.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Conversion Result */}
          {tab === "convert" && convertResult && (
            <div className="grid gap-3 sm:grid-cols-2">
              {convertResult.conversions.map((item) => (
                <div
                  key={item.style}
                  className="bento-card flex flex-col justify-between gap-3 p-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <StyleBadge style={item.style} />
                      <CopyButton text={item.formattedCitation} label="Copy" />
                    </div>
                    <p className="hanging-indent rounded-xl bg-white/90 p-3 text-sm leading-relaxed text-ink ring-1 ring-gray-100">
                      {item.formattedCitation}
                    </p>
                    <p className="text-xs text-ink-subtle">
                      In-text: {item.inTextParenthetical}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state preview strip before user submits */}
          {!hasResult && (
            <div className="bento-card flex h-full flex-col justify-between gap-4 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                  Generated Output
                </span>
                <span className="rounded-full bg-aurora-soft px-2.5 py-0.5 text-[11px] font-semibold text-aurora-ink">
                  Ready
                </span>
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-ink">
                  Your formatted reference will appear here
                </p>
                <p className="text-xs text-ink-subtle">
                  Includes full bibliography text, parenthetical &amp; narrative
                  in-text citations, BibTeX export, and missing-field checks.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab("generate");
                    setShowManual(false);
                    setRawInput(SAMPLE_SINGLE);
                  }}
                  className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-muted ring-1 ring-gray-200 transition hover:text-aurora-ink"
                >
                  Load sample paper
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("bibliography");
                    setBatchText(SAMPLE_BATCH);
                  }}
                  className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-muted ring-1 ring-gray-200 transition hover:text-aurora-ink"
                >
                  Try 3-source batch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("convert");
                    setConvertInput(SAMPLE_CONVERT);
                  }}
                  className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink-muted ring-1 ring-gray-200 transition hover:text-aurora-ink"
                >
                  Convert IEEE → APA
                </button>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent("biblocite:open-assistant", {
                        detail: { style },
                      })
                    )
                  }
                  className="rounded-full bg-aurora-soft px-3 py-1.5 text-xs font-semibold text-aurora-ink transition hover:bg-aurora-ink hover:text-white"
                >
                  Ask Citation Assistant
                </button>
              </div>
            </div>
          )}
        </div>

        {/* DEEP INDIGO SAVED LIBRARY BENTO TILE */}
        <Link
          href="/library"
          className="group flex min-h-[168px] flex-col justify-between rounded-3xl p-6 text-white shadow-bento transition hover:-translate-y-0.5 hover:shadow-lg lg:col-span-4"
          style={{
            backgroundImage: "linear-gradient(145deg, #1E1B4B, #312E81)",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Saved Library
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium backdrop-blur">
              Local
            </span>
          </div>

          <div className="flex items-end justify-between gap-3 pt-6">
            <div>
              <p className="text-4xl font-bold leading-none tracking-tight">
                {libraryCount}
              </p>
              <p className="mt-1.5 text-xs text-indigo-200">
                Export .txt, .md, or .bib anytime
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold backdrop-blur transition group-hover:bg-white/25">
              <span>Open</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
