export type CitationStyleId =
  | "apa7"
  | "mla9"
  | "ieee"
  | "chicago17"
  | "harvard"
  | "vancouver";

export type SourceType =
  | "auto"
  | "journal_article"
  | "book"
  | "book_chapter"
  | "conference_paper"
  | "website"
  | "thesis"
  | "report"
  | "preprint";

export type ApiKeyScope =
  | "citations:write"
  | "citations:validate"
  | "citations:convert"
  | "keys:admin";

export interface CitationStyleInfo {
  id: CitationStyleId;
  name: string;
  shortName: string;
  edition: string;
  discipline: string;
  inTextExample: string;
  referenceExample: string;
}

export interface StructuredSource {
  sourceType?: SourceType;
  title?: string;
  authors?: string[];
  year?: string;
  journalOrVenue?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  edition?: string;
  location?: string;
  doi?: string;
  url?: string;
  accessedDate?: string;
  isbn?: string;
}

export interface ExtractedMetadata {
  sourceType: Exclude<SourceType, "auto">;
  title: string;
  authors: string[];
  year: string;
  journalOrVenue?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  publisher?: string;
  doi?: string;
  url?: string;
  accessedDate?: string;
}

export interface CitationResult {
  id: string;
  style: CitationStyleId;
  styleName: string;
  formattedCitation: string;
  inTextParenthetical: string;
  inTextNarrative: string;
  bibtex: string;
  metadata: ExtractedMetadata;
  warnings: string[];
  completenessScore: number;
  createdAt: string;
}

export interface BibliographyResult {
  style: CitationStyleId;
  styleName: string;
  sortOrder: "alphabetical" | "numeric" | "input";
  totalSubmitted: number;
  totalGenerated: number;
  duplicatesRemoved: number;
  entries: CitationResult[];
  formattedBibliography: string;
  bibtexCollection: string;
  warnings: string[];
  generatedAt: string;
}

export interface ValidationIssue {
  field: string;
  severity: "error" | "warning" | "info";
  message: string;
  suggestion: string;
}

export interface CitationValidationResult {
  originalCitation: string;
  detectedStyle: string;
  targetStyle: CitationStyleId;
  targetStyleName: string;
  isValid: boolean;
  accuracyScore: number;
  correctedCitation: string;
  inTextParenthetical: string;
  inTextNarrative: string;
  bibtex: string;
  issues: ValidationIssue[];
  summary: string;
}

export interface CitationConversionItem {
  style: CitationStyleId;
  styleName: string;
  formattedCitation: string;
  inTextParenthetical: string;
  inTextNarrative: string;
  bibtex: string;
  notes: string;
}

export interface CitationConversionResult {
  originalCitation: string;
  detectedSourceStyle: string;
  extractedMetadata: ExtractedMetadata;
  conversions: CitationConversionItem[];
}

export interface SavedReferenceItem extends CitationResult {
  tags: string[];
  notes?: string;
}

export interface ApiMeta {
  requestId: string;
  timestamp: string;
  model?: string;
  latencyMs?: number;
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta: ApiMeta;
}

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantSuggestedCitation {
  style: CitationStyleId;
  formattedCitation: string;
  inTextParenthetical: string;
  inTextNarrative: string;
  bibtex: string;
}

export interface AssistantReplyResult {
  reply: string;
  suggestedCitation: AssistantSuggestedCitation | null;
  followUpPrompts: string[];
}
