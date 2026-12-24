import type { CitationStyleId, CitationStyleInfo, SourceType } from "./types";

export const CITATION_STYLES: CitationStyleInfo[] = [
  {
    id: "apa7",
    name: "APA 7th Edition",
    shortName: "APA 7",
    edition: "7th ed. (2020)",
    discipline: "Psychology, Education, Social Sciences",
    inTextExample: "(Vaswani et al., 2017)",
    referenceExample:
      "Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, Ł., & Polosukhin, I. (2017). Attention is all you need. Advances in Neural Information Processing Systems, 30, 5998–6008.",
  },
  {
    id: "mla9",
    name: "MLA 9th Edition",
    shortName: "MLA 9",
    edition: "9th ed. (2021)",
    discipline: "Humanities, Literature, Cultural Studies",
    inTextExample: "(Vaswani et al. 5998)",
    referenceExample:
      'Vaswani, Ashish, et al. "Attention Is All You Need." Advances in Neural Information Processing Systems, vol. 30, 2017, pp. 5998–6008.',
  },
  {
    id: "ieee",
    name: "IEEE Style",
    shortName: "IEEE",
    edition: "IEEE Editorial Style Manual",
    discipline: "Engineering, Computer Science, AI/ML",
    inTextExample: "[1]",
    referenceExample:
      '[1] A. Vaswani et al., "Attention is all you need," in Adv. Neural Inf. Process. Syst., vol. 30, 2017, pp. 5998–6008.',
  },
  {
    id: "chicago17",
    name: "Chicago 17th (Author-Date)",
    shortName: "Chicago 17",
    edition: "17th ed. (2017)",
    discipline: "History, Business, Fine Arts",
    inTextExample: "(Vaswani et al. 2017, 5998)",
    referenceExample:
      'Vaswani, Ashish, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, and Illia Polosukhin. 2017. "Attention Is All You Need." Advances in Neural Information Processing Systems 30: 5998–6008.',
  },
  {
    id: "harvard",
    name: "Harvard Referencing",
    shortName: "Harvard",
    edition: "Cite Them Right (standard)",
    discipline: "Business, Law, UK & Commonwealth Universities",
    inTextExample: "(Vaswani et al., 2017)",
    referenceExample:
      "Vaswani, A. et al. (2017) 'Attention is all you need', Advances in Neural Information Processing Systems, 30, pp. 5998–6008.",
  },
  {
    id: "vancouver",
    name: "Vancouver Style",
    shortName: "Vancouver",
    edition: "ICMJE Recommendations",
    discipline: "Medicine, Life Sciences, Healthcare",
    inTextExample: "(1)",
    referenceExample:
      "1. Vaswani A, Shazeer N, Parmar N, Uszkoreit J, Jones L, Gomez AN, et al. Attention is all you need. Adv Neural Inf Process Syst. 2017;30:5998–6008.",
  },
];

export const CITATION_STYLE_MAP: Record<CitationStyleId, CitationStyleInfo> =
  CITATION_STYLES.reduce(
    (acc, style) => {
      acc[style.id] = style;
      return acc;
    },
    {} as Record<CitationStyleId, CitationStyleInfo>
  );

export const SOURCE_TYPE_OPTIONS: { value: SourceType; label: string }[] = [
  { value: "auto", label: "Auto-detect source type" },
  { value: "journal_article", label: "Journal Article" },
  { value: "conference_paper", label: "Conference Paper" },
  { value: "book", label: "Book" },
  { value: "book_chapter", label: "Book Chapter" },
  { value: "website", label: "Website / Online Article" },
  { value: "preprint", label: "Preprint (arXiv / SSRN)" },
  { value: "thesis", label: "Thesis / Dissertation" },
  { value: "report", label: "Technical Report" },
];

export function getStyleInfo(styleId: CitationStyleId): CitationStyleInfo {
  return CITATION_STYLE_MAP[styleId];
}
