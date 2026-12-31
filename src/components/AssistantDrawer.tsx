"use client";

import {
  BookmarkCheck,
  BookmarkPlus,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { addToLibrary, loadLibrary } from "@/lib/library-storage";
import { CITATION_STYLES, getStyleInfo } from "@/lib/styles";
import type {
  AssistantSuggestedCitation,
  CitationStyleId,
} from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { StyleBadge } from "./StyleBadge";

interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestedCitation?: AssistantSuggestedCitation | null;
  followUpPrompts?: string[];
  isError?: boolean;
}

const STARTER_PROMPTS = [
  "How do I cite a YouTube video in APA 7th?",
  "IEEE vs APA 7 for conference papers?",
  "Review my saved library for consistency",
  "Fix: Vaswani A 2017 Attention is all you need NeurIPS",
];

// Fallback icon wrapper in case lucide version lacks MessageSquareSparkle
function AssistantIcon({ className }: { className?: string }) {
  return <Sparkles className={className} />;
}

export function AssistantDrawer() {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<CitationStyleId>("apa7");
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [savedTurns, setSavedTurns] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handleOpenEvent(ev: Event) {
      const custom = ev as CustomEvent<{
        style?: CitationStyleId;
        prompt?: string;
      }>;
      if (custom.detail?.style) setStyle(custom.detail.style);
      setOpen(true);
      if (custom.detail?.prompt) {
        setInput(custom.detail.prompt);
      }
    }
    window.addEventListener("biblocite:open-assistant", handleOpenEvent);
    return () =>
      window.removeEventListener("biblocite:open-assistant", handleOpenEvent);
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  async function sendMessage(textOverride?: string) {
    const content = (textOverride ?? input).trim();
    if (content.length < 2 || content.length > 2000 || loading) return;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: "user",
      content,
    };

    const nextHistory = messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));

    const libraryContext = loadLibrary()
      .filter((item) => typeof item?.formattedCitation === "string")
      .slice(0, 8)
      .map((item) => {
        const entry = `[${item.style}] ${item.formattedCitation}`;
        const marker = " [excerpt]";
        return entry.length <= 600 ? entry : entry.slice(0, 600 - marker.length) + marker;
      });

    setMessages((prev) => [...prev, userTurn]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/workspace/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BibloCite-UI": "1",
        },
        body: JSON.stringify({
          message: content,
          style,
          history: nextHistory,
          libraryContext,
        }),
      });
      const json = await res.json();

      if (!res.ok || !json.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: "assistant",
            content:
              json?.error?.message ||
              "Sorry, I couldn't respond right now. Please try again.",
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: json.data.reply,
          suggestedCitation: json.data.suggestedCitation ?? null,
          followUpPrompts: json.data.followUpPrompts ?? [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content: "Network error while contacting the citation assistant.",
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSaveCitation(turnId: string, cit: AssistantSuggestedCitation) {
    const info = getStyleInfo(cit.style);
    const yearMatch = cit.formattedCitation.match(/\b(19|20)\d{2}\b/);
    addToLibrary(
      {
        id: `ast_${turnId}`,
        style: cit.style,
        styleName: info?.name ?? cit.style,
        formattedCitation: cit.formattedCitation,
        inTextParenthetical: cit.inTextParenthetical,
        inTextNarrative: cit.inTextNarrative,
        bibtex: cit.bibtex,
        metadata: {
          sourceType: "journal_article",
          title: cit.formattedCitation.slice(0, 80),
          authors: [],
          year: yearMatch ? yearMatch[0] : "n.d.",
        },
        warnings: [],
        completenessScore: 85,
        createdAt: new Date().toISOString(),
      },
      ["assistant", cit.style]
    );
    setSavedTurns((prev) => new Set(prev).add(turnId));
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  }

  return (
    <>
      {/* Floating Launch Pill */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open BibloCite Assistant"
          className="fixed bottom-20 right-5 z-50 inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:scale-[1.03] hover:shadow-xl sm:bottom-16 sm:right-6"
          style={{
            backgroundImage: "linear-gradient(135deg, #7C3AED, #0EA5E9)",
          }}
        >
          <AssistantIcon className="h-4 w-4" />
          <span>Ask Assistant</span>
        </button>
      )}

      {/* Backdrop on mobile */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-indigo-950/20 backdrop-blur-[2px] sm:hidden"
        />
      )}

      {/* Frosted Aurora Glass Assistant Drawer */}
      {open && (
        <aside
          aria-label="BibloCite AI Citation Assistant"
          className="fixed bottom-0 right-0 z-50 flex h-[86dvh] max-h-[100dvh] w-full flex-col overflow-hidden border border-purple-100 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[82vh] sm:w-[410px] sm:rounded-3xl sm:pb-0"
        >
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 bg-white px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm"
                style={{
                  backgroundImage: "linear-gradient(135deg, #7C3AED, #0EA5E9)",
                }}
              >
                <AssistantIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0 leading-tight">
                <h2 className="truncate text-sm font-bold text-ink">
                  BibloCite Assistant
                </h2>
                <p className="text-[11px] text-ink-subtle">
                  Citation &amp; bibliography helper
                </p>
              </div>
            </div>

            <div className="flex w-full items-center justify-end gap-1.5 sm:w-auto">
              <select
                aria-label="Assistant citation style"
                value={style}
                onChange={(e) => setStyle(e.target.value as CitationStyleId)}
                className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-ink focus:border-aurora-violet focus:outline-none"
              >
                {CITATION_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Clear conversation"
                  className="rounded-full p-1.5 text-ink-subtle transition hover:bg-gray-100 hover:text-ink"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close assistant"
                className="rounded-full p-1.5 text-ink-subtle transition hover:bg-gray-100 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-[#F8F7FC] px-4 py-4"
          >
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center space-y-4">
                <div className="text-center">
                  <p className="text-sm font-semibold text-ink">
                    How can I help with your references?
                  </p>
                  <p className="mt-1 text-xs text-ink-subtle">
                    Ask citation rules, fix messy entries, compare styles, or
                    review your saved library.
                  </p>
                </div>
                <div className="space-y-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="w-full rounded-2xl border border-gray-200/80 bg-white/90 px-3.5 py-2.5 text-left text-xs font-medium text-ink-muted transition hover:border-purple-200 hover:bg-aurora-soft/60 hover:text-aurora-ink"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      turn.role === "user"
                        ? "text-white shadow-sm"
                        : turn.isError
                          ? "border border-red-200 bg-red-50 text-red-800"
                          : "border border-gray-200/80 bg-white text-ink shadow-sm"
                    }`}
                    style={
                      turn.role === "user"
                        ? {
                            backgroundImage:
                              "linear-gradient(135deg, #7C3AED, #6366F1)",
                          }
                        : undefined
                    }
                  >
                    {turn.content}
                  </div>

                  {/* Structured One-Click Citation Card */}
                  {turn.suggestedCitation && (
                    <div className="mt-2 w-full max-w-[95%] space-y-2 rounded-2xl border border-purple-200/80 bg-white p-3 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <StyleBadge style={turn.suggestedCitation.style} />
                        <div className="flex items-center gap-1.5">
                          <CopyButton
                            text={turn.suggestedCitation.formattedCitation}
                            label="Copy"
                          />
                          <CopyButton
                            text={turn.suggestedCitation.bibtex}
                            label="BibTeX"
                          />
                          <button
                            type="button"
                            disabled={savedTurns.has(turn.id)}
                            onClick={() =>
                              handleSaveCitation(
                                turn.id,
                                turn.suggestedCitation!
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              savedTurns.has(turn.id)
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-aurora-soft text-aurora-ink hover:bg-aurora-ink hover:text-white"
                            }`}
                          >
                            {savedTurns.has(turn.id) ? (
                              <BookmarkCheck className="h-3 w-3" />
                            ) : (
                              <BookmarkPlus className="h-3 w-3" />
                            )}
                            <span>
                              {savedTurns.has(turn.id) ? "Saved" : "Save"}
                            </span>
                          </button>
                        </div>
                      </div>
                      <p className="hanging-indent text-xs leading-relaxed text-ink">
                        {turn.suggestedCitation.formattedCitation}
                      </p>
                      <p className="text-[11px] text-ink-subtle">
                        In-text: {turn.suggestedCitation.inTextParenthetical}
                      </p>
                    </div>
                  )}

                  {/* Follow-up Suggestions */}
                  {turn.followUpPrompts && turn.followUpPrompts.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {turn.followUpPrompts.map((fp) => (
                        <button
                          key={fp}
                          type="button"
                          onClick={() => void sendMessage(fp)}
                          className="rounded-full border border-purple-200/80 bg-white/90 px-2.5 py-1 text-[11px] font-medium text-aurora-ink transition hover:bg-aurora-soft"
                        >
                          {fp}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="inline-flex items-center gap-2 rounded-2xl border border-gray-200/80 bg-white px-3.5 py-2 text-xs text-ink-subtle shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-aurora-ink" />
                <span>Thinking...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-gray-200/70 bg-white/95 p-3"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 pl-3 focus-within:border-aurora-violet focus-within:shadow-focus">
              <textarea
                maxLength={2000}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about citations..."
                className="max-h-24 flex-1 resize-none bg-transparent py-1.5 text-xs text-ink placeholder:text-ink-subtle focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 2}
                aria-label="Send message"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white transition hover:opacity-95 disabled:opacity-40"
                style={{
                  backgroundImage: "linear-gradient(135deg, #7C3AED, #0EA5E9)",
                }}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </aside>
      )}
    </>
  );
}
