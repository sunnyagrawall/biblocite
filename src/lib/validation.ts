import { z } from "zod";

function isSafeHttpUrlOrEmpty(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const citationStyleSchema = z.enum([
  "apa7",
  "mla9",
  "ieee",
  "chicago17",
  "harvard",
  "vancouver",
]);

export const sourceTypeSchema = z.enum([
  "auto",
  "journal_article",
  "book",
  "book_chapter",
  "conference_paper",
  "website",
  "thesis",
  "report",
  "preprint",
]);

export const structuredSourceSchema = z
  .object({
    sourceType: sourceTypeSchema.optional(),
    title: z.string().trim().max(500).optional(),
    authors: z.array(z.string().trim().min(1).max(160)).max(40).optional(),
    year: z.string().trim().max(20).optional(),
    journalOrVenue: z.string().trim().max(300).optional(),
    volume: z.string().trim().max(40).optional(),
    issue: z.string().trim().max(40).optional(),
    pages: z.string().trim().max(40).optional(),
    publisher: z.string().trim().max(200).optional(),
    edition: z.string().trim().max(60).optional(),
    location: z.string().trim().max(150).optional(),
    doi: z.string().trim().max(200).optional(),
    url: z
      .string()
      .trim()
      .max(500)
      .refine(isSafeHttpUrlOrEmpty, "URL must start with http:// or https://")
      .optional(),
    accessedDate: z.string().trim().max(60).optional(),
    isbn: z.string().trim().max(40).optional(),
  })
  .strict();

export const generateCitationRequestSchema = z
  .object({
    style: citationStyleSchema.default("apa7"),
    rawInput: z.string().trim().max(4000).optional(),
    source: structuredSourceSchema.optional(),
    lookupDoi: z.boolean().optional().default(true),
  })
  .strict()
  .refine(
    (data) => {
      const hasRaw = Boolean(data.rawInput && data.rawInput.length >= 3);
      const hasStructured = Boolean(
        data.source &&
          (data.source.title ||
            data.source.doi ||
            data.source.url ||
            (data.source.authors && data.source.authors.length > 0))
      );
      return hasRaw || hasStructured;
    },
    {
      message:
        "Provide either 'rawInput' (at least 3 characters) or structured 'source' metadata (title, authors, doi, or url).",
    }
  );

export const bibliographyRequestSchema = z
  .object({
    style: citationStyleSchema.default("apa7"),
    sources: z
      .array(z.string().trim().min(3).max(2000))
      .min(1, "Provide at least 1 source.")
      .max(25, "Maximum 25 sources per batch request."),
    sortOrder: z.enum(["alphabetical", "numeric", "input"]).optional(),
    deduplicate: z.boolean().optional().default(true),
  })
  .strict();

export const validateCitationRequestSchema = z
  .object({
    citation: z
      .string()
      .trim()
      .min(5, "Citation must be at least 5 characters.")
      .max(3000),
    targetStyle: citationStyleSchema.default("apa7"),
  })
  .strict();

export const convertCitationRequestSchema = z
  .object({
    citation: z
      .string()
      .trim()
      .min(5, "Citation must be at least 5 characters.")
      .max(3000),
    sourceStyle: z
      .union([citationStyleSchema, z.literal("auto")])
      .default("auto"),
    targetStyles: z
      .array(citationStyleSchema)
      .min(1, "Select at least one target style.")
      .max(6, "Maximum 6 target styles per request."),
  })
  .strict();

export const createApiKeyRequestSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(2, "Label must be at least 2 characters.")
      .max(80, "Label must be under 80 characters.")
      .regex(/^[a-zA-Z0-9 ._\-()/]+$/, "Label contains unsupported characters."),
    scopes: z
      .array(
        z.enum([
          "citations:write",
          "citations:validate",
          "citations:convert",
          "keys:admin",
        ])
      )
      .min(1)
      .default(["citations:write", "citations:validate", "citations:convert"]),
    rateLimitPerMin: z.number().int().min(1).max(120).default(20),
    expiresInDays: z.number().int().min(1).max(365).default(90),
  })
  .strict();

export const doiLookupSchema = z
  .object({
    doi: z
      .string()
      .trim()
      .min(5, "DOI is required.")
      .max(200, "DOI is too long."),
  })
  .strict();

export const assistantChatRequestSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(2, "Enter a question or citation prompt.")
      .max(2000, "Message must be under 2000 characters."),
    style: citationStyleSchema.default("apa7"),
    history: z
      .array(
        z
          .object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(2000),
          })
          .strict()
      )
      .max(10)
      .optional()
      .default([]),
    libraryContext: z
      .array(z.string().trim().min(1).max(600))
      .max(12)
      .optional()
      .default([]),
  })
  .strict();
