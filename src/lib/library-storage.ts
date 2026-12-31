"use client";

import type { CitationResult, SavedReferenceItem } from "./types";
import { extractDoi } from "./crossref";

const STORAGE_KEY = "biblocite_saved_library_v1";

export function loadLibrary(): SavedReferenceItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedReferenceItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const LIBRARY_UPDATED_EVENT = "biblocite:library-updated";

export function saveLibrary(items: SavedReferenceItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(LIBRARY_UPDATED_EVENT));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function addToLibrary(
  citation: CitationResult,
  tags: string[] = []
): SavedReferenceItem[] {
  const existing = loadLibrary();
  const doi = referenceDoi(citation);
  const alreadyExists = existing.some(
    (item) =>
      item.id === citation.id ||
      (item.style === citation.style &&
        ((doi !== null && referenceDoi(item) === doi) ||
          item.formattedCitation.trim() === citation.formattedCitation.trim()))
  );

  if (alreadyExists) return existing;

  const newItem: SavedReferenceItem = {
    ...citation,
    tags,
  };
  const next = [newItem, ...existing];
  saveLibrary(next);
  return next;
}

function referenceDoi(item: CitationResult): string | null {
  const doi = item.metadata?.doi?.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "");
  if (doi && /^10\.\d{4,9}\/\S+$/i.test(doi)) return doi.toLowerCase();
  return extractDoi(item.formattedCitation)?.toLowerCase() ?? null;
}

export function removeFromLibrary(id: string): SavedReferenceItem[] {
  const next = loadLibrary().filter((item) => item.id !== id);
  saveLibrary(next);
  return next;
}

export function clearLibrary(): void {
  saveLibrary([]);
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
