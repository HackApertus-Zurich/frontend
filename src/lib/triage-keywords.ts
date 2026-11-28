import { foundKeywords } from "@/lib/relevance-explain";

/** English keys of the UI message table for the three scoring signals. */
export const SIGNAL_LABELS: Record<string, string> = {
  model: "Model",
  rules: "Rules",
  similarity: "Similarity",
};

type KeywordRow = { top_keywords?: string[] | null };

/** Distinct keyword tags of the given rows, sorted for the filter dropdown. */
export function keywordOptions(rows: KeywordRow[]): string[] {
  return [...new Set(rows.flatMap((row) => foundKeywords(row.top_keywords)))].sort((a, b) =>
    a.localeCompare(b),
  );
}

/** True when no keyword is selected or the row shows at least one selected keyword tag. */
export function matchesKeywords(row: KeywordRow, selected: Set<string>): boolean {
  return selected.size === 0 || foundKeywords(row.top_keywords).some((k) => selected.has(k));
}
