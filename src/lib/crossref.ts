import type { StructuredSource } from "./types";

const DOI_REGEX = /\b(10\.\d{4,9}\/[-._;()/:A-Z0-9]+)\b/i;

export function extractDoi(input: string): string | null {
  const cleaned = input
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
  const match = cleaned.match(DOI_REGEX);
  return match ? match[1].replace(/[.,;)\]]+$/, "") : null;
}

interface CrossrefAuthor {
  given?: string;
  family?: string;
  name?: string;
}

interface CrossrefMessage {
  type?: string;
  title?: string[];
  author?: CrossrefAuthor[];
  issued?: { "date-parts"?: number[][] };
  "container-title"?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  publisher?: string;
  DOI?: string;
  URL?: string;
  ISBN?: string[];
}

function mapCrossrefType(type?: string): StructuredSource["sourceType"] {
  switch (type) {
    case "journal-article":
      return "journal_article";
    case "proceedings-article":
      return "conference_paper";
    case "book":
    case "monograph":
    case "edited-book":
      return "book";
    case "book-chapter":
    case "book-section":
      return "book_chapter";
    case "posted-content":
      return "preprint";
    case "report":
      return "report";
    case "dissertation":
      return "thesis";
    default:
      return "auto";
  }
}

export async function lookupDoiMetadata(
  rawDoi: string
): Promise<StructuredSource | null> {
  const doi = extractDoi(rawDoi);
  if (!doi) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(
      `https://api.crossref.org/works/${encodeURIComponent(doi)}`,
      {
        headers: {
          Accept: "application/json",
          "User-Agent": "BibloCite/1.0 (Academic Citation Assistant)",
        },
        signal: controller.signal,
        cache: "no-store",
      }
    );

    if (!response.ok) return null;
    const json = (await response.json()) as { message?: CrossrefMessage };
    const msg = json.message;
    if (!msg) return null;

    const authors = (msg.author ?? [])
      .map((a) => {
        if (a.name) return a.name.trim();
        return [a.given, a.family].filter(Boolean).join(" ").trim();
      })
      .filter(Boolean);

    const yearPart = msg.issued?.["date-parts"]?.[0]?.[0];

    return {
      sourceType: mapCrossrefType(msg.type),
      title: msg.title?.[0]?.trim(),
      authors: authors.length > 0 ? authors : undefined,
      year: yearPart ? String(yearPart) : undefined,
      journalOrVenue: msg["container-title"]?.[0]?.trim(),
      volume: msg.volume,
      issue: msg.issue,
      pages: msg.page,
      publisher: msg.publisher,
      doi: msg.DOI ?? doi,
      url: msg.URL ?? `https://doi.org/${doi}`,
      isbn: msg.ISBN?.[0],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
