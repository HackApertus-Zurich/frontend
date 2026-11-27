import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { JudgmentResultContent } from "@/components/JudgmentResultContent";
import { Button } from "@/components/ui/button";
import {
  findHistoricalJudgments,
  searchTeamJudgments,
  type SearchPage,
} from "@/lib/judgment-search";
import { useNotebook } from "@/lib/use-notebook";
import { pageHead } from "@/lib/page-head";

const PAGE_SIZE = 24;

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): { q?: string; page?: number } => ({
    ...(typeof search["q"] === "string" ? { q: search["q"].trim().slice(0, 160) } : {}),
    ...(typeof search["page"] === "number" &&
    Number.isSafeInteger(search["page"]) &&
    search["page"] > 1 &&
    search["page"] <= 10000
      ? { page: search["page"] }
      : {}),
  }),
  head: () => pageHead("Search results", "Find text in judgments and summaries."),
  component: SearchRoute,
});

function SearchRoute() {
  const { q = "", page = 1 } = Route.useSearch();
  return <Results key={JSON.stringify([q, page])} q={q} page={page} />;
}

function Results({ q, page }: { q: string; page: number }) {
  const { cases } = useNotebook();
  const [team, setTeam] = useState<SearchPage>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const local = useMemo(() => findHistoricalJudgments(cases, q), [cases, q]);
  const offset = (page - 1) * PAGE_SIZE;

  useEffect(() => {
    if (q.length < 2) return;
    const request = new AbortController();
    searchTeamJudgments(q, PAGE_SIZE, offset, request.signal)
      .then((result) => {
        if (!request.signal.aborted) setTeam(result);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [q, offset, attempt]);

  const teamTotal = team?.total ?? 0;
  const localOffset = Math.max(0, offset - teamTotal);
  const hits = [
    ...(team?.hits ?? []),
    ...local.slice(localOffset, localOffset + PAGE_SIZE - (team?.hits.length ?? 0)),
  ];
  const total = teamTotal + local.length;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const ready = Boolean(team) || failed;

  return (
    <main className="list-page">
      <header className="mb-6">
        <h1 className="text-4xl">Search results</h1>
        {q.length >= 2 && (
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            {ready
              ? `${total.toLocaleString("en-GB")} results for “${q}”`
              : `Searching for “${q}”…`}
          </p>
        )}
      </header>
      {q.length < 2 && (
        <p className="text-sm">Enter at least two characters in the search field.</p>
      )}
      {failed && (
        <div
          className="input-glass mb-4 flex flex-wrap items-center gap-3 p-4 text-sm"
          role="alert"
        >
          Team search is unavailable. Showing historical library results.
          <Button
            variant="outline"
            onClick={() => {
              setFailed(false);
              retry((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </div>
      )}
      {ready && hits.length > 0 && (
        <ul className="output-paper overflow-hidden">
          {hits.map((hit) => (
            <li key={`${hit.team}-${hit.id}`} className="border-b last:border-0">
              <Link
                to="/list"
                search={{ source: hit.team ? "team" : "local", caseId: hit.id }}
                className="block px-6 py-4 text-sm hover:bg-muted focus-visible:bg-muted"
              >
                <JudgmentResultContent hit={hit} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {ready && !total && <p className="output-paper p-6">No matching judgments.</p>}
      {ready && total > 0 && (
        <nav
          className="mt-5 flex flex-wrap items-center justify-between gap-3"
          aria-label="Search result pages"
        >
          {page > 1 ? (
            <Button asChild variant="outline">
              <Link to="/search" search={{ q, page: Math.min(page - 1, lastPage) }}>
                <ArrowLeft /> Previous
              </Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            {hits.length
              ? `${offset + 1}–${offset + hits.length} of ${total.toLocaleString("en-GB")}`
              : "No results on this page"}
          </span>
          {page < lastPage ? (
            <Button asChild variant="outline">
              <Link to="/search" search={{ q, page: page + 1 }}>
                Next <ArrowRight />
              </Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </main>
  );
}
