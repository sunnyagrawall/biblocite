import { getStyleInfo } from "@/lib/styles";
import type { CitationStyleId } from "@/lib/types";

export function StyleBadge({ style }: { style: CitationStyleId }) {
  const info = getStyleInfo(style);
  return (
    <span className="inline-flex items-center rounded-full bg-aurora-soft px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-aurora-ink">
      {info?.shortName ?? style.toUpperCase()}
    </span>
  );
}
