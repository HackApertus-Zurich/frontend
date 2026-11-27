import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findHistoricalJudgments } from "@/lib/judgment-search";
import { reviewStatuses, useNotebook } from "@/lib/use-notebook";
export function CaseList({
  caseId,
  q,
  sort,
  status,
  onStatus,
  onQuery,
  onSort,
}: {
  caseId: string;
  q: string;
  sort: string;
  status: string;
  onStatus: (status: string) => void;
  onQuery: (q: string) => void;
  onSort: (sort: string) => void;
}) {
  const nb = useNotebook();
  const query = q.trim();
  const fullTextIds =
    query.length >= 2
      ? new Set(findHistoricalJudgments(nb.cases, query).map((hit) => hit.id))
      : null;
  const rows = nb.cases
    .filter((c) =>
      caseId
        ? c.id === caseId
        : (status === "All" || (c.status !== "awaiting" && nb.status(c.id) === status)) &&
          (fullTextIds
            ? fullTextIds.has(c.id)
            : !query ||
              [c.title, c.id, c.sourceTitle ?? "", ...c.summaries.de, ...c.summaries.fr].some(
                (text) => text.toLowerCase().includes(query.toLowerCase()),
              )),
    )
    .sort((a, b) =>
      sort === "decision"
        ? (b.decisionDate ?? "").localeCompare(a.decisionDate ?? "")
        : sort === "publication"
          ? (b.publicationDate ?? "").localeCompare(a.publicationDate ?? "")
          : (b.relevance?.score ?? -1) - (a.relevance?.score ?? -1),
    );
  return (
    <main className="list-page">
      <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div>
          <p className="eyebrow">YOUR REFERENCE LIBRARY</p>
          <h1 className="mt-3 text-4xl">The case list.</h1>
        </div>
        <span className="demo-label">Historical judgments</span>
      </div>
      <div className="input-glass mb-5 grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="flex min-w-0 items-center gap-3">
          <Search className="size-4 shrink-0" />
          <input
            aria-label="Search judgments"
            placeholder="Search judgments"
            value={q}
            onChange={(e) => onQuery(e.target.value)}
            className="min-w-0 w-full bg-transparent text-sm outline-hidden"
          />
        </label>
        <select
          aria-label="Review status"
          value={status}
          onChange={(e) => onStatus(e.target.value)}
          className="rounded-full bg-popover px-3 py-2 text-xs"
        >
          {["All", ...reviewStatuses].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          aria-label="Sort judgments"
          value={sort}
          onChange={(e) => onSort(e.target.value)}
          className="rounded-full bg-popover px-3 py-2 text-xs"
        >
          <option value="relevance">Relevance</option>
          <option value="decision">Decision date</option>
          <option value="publication">Published</option>
        </select>
      </div>
      {sort === "publication" && (
        <p className="mb-3 text-xs text-muted-foreground">
          {nb.cases.some((c) => c.publicationDate)
            ? "Judgments without a publication date appear last."
            : "Publication dates are unavailable. Showing relevance order."}
        </p>
      )}
      <div className="output-paper overflow-hidden">
        <div className="flex justify-between border-b px-6 py-4 text-[10px] text-muted-foreground">
          <span>JUDGMENT / SOURCE</span>
          <span>RELEVANCE</span>
        </div>
        <ul>
          {rows.map((c) => (
            <li key={c.id} className="border-b last:border-0">
              <Link
                to="/study"
                onClick={() => nb.select(c.id)}
                className="case-list-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 px-6 py-6 hover:bg-muted"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-muted-foreground">
                    {c.id} {c.decisionDate && ` · ${c.decisionDate}`}
                  </p>
                  <h2 className="mt-2 text-lg leading-snug">{c.title}</h2>
                  {c.status !== "awaiting" && (
                    <p className="mt-2 text-xs text-muted-foreground">{nb.status(c.id)}</p>
                  )}
                  {c.status === "awaiting" && (
                    <p className="mt-2 text-xs text-muted-foreground">Awaiting processing</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <div className="text-right">
                    <p className="text-2xl text-accent">{c.relevance?.score ?? "—"}</p>
                    <p className="text-[9px] text-muted-foreground">Demo score</p>
                  </div>
                  <ArrowUpRight className="hidden size-4 sm:block" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
        {!rows.length && (
          <div className="p-10 text-center">
            <p>No matching judgments</p>
            <Button variant="ghost" onClick={() => onQuery("")} className="mt-3">
              Clear search
            </Button>
          </div>
        )}
      </div>
      <p className="mt-5 text-xs text-muted-foreground">{rows.length} judgments</p>
    </main>
  );
}
