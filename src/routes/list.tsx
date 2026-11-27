import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TeamWorkspace } from "@/team/TeamWorkspace";
import { CaseList } from "@/components/CaseList";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/list")({
  validateSearch: (
    s: Record<string, unknown>,
  ): {
    q?: string;
    sort?: string;
    status?: string;
    caseId?: string;
    source?: "local" | "team";
  } => ({
    ...(s["source"] === "team" || s["source"] === "local" ? { source: s["source"] } : {}),
    ...(typeof s["caseId"] === "string" && s["caseId"].length <= 80 ? { caseId: s["caseId"] } : {}),
    ...(typeof s["q"] === "string" ? { q: s["q"].trim().slice(0, 160) } : {}),
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
    ...(typeof s["sort"] === "string" ? { sort: s["sort"] } : {}),
  }),
  head: ({ match }) =>
    match.search.source === "team"
      ? pageHead("Triage", "Review, filter and rank team judgments.")
      : pageHead("Historical library", "Search historical judgments and open a case for study."),
  component: ListPage,
});
function ListPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  if (s.source === "team")
    return <TeamWorkspace page="triage" caseId={s.caseId ?? ""} query={s.q ?? ""} />;
  return (
    <>
      <nav aria-label="Judgment library" className="list-page library-switch">
        {s.caseId && (
          <Button asChild variant="ghost">
            <Link to="/list" search={{ source: "local" }}>
              Show all historical judgments
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link to="/list" search={{ source: "team", ...(s.q ? { q: s.q } : {}) }}>
            Open team triage
          </Link>
        </Button>
      </nav>
      <CaseList
        caseId={s.caseId ?? ""}
        q={s.q ?? ""}
        status={s.status ?? "All"}
        onStatus={(status) => {
          void navigate({ to: ".", search: (prev) => ({ ...prev, status }), resetScroll: false });
        }}
        sort={s.sort ?? "relevance"}
        onQuery={(q) => {
          void navigate({
            to: ".",
            search: ({ caseId: _caseId, ...prev }) => ({ ...prev, q }),
            resetScroll: false,
          });
        }}
        onSort={(sort) => {
          void navigate({ to: ".", search: (prev) => ({ ...prev, sort }), resetScroll: false });
        }}
      />
    </>
  );
}
