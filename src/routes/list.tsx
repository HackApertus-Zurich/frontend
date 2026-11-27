import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { TeamWorkspace } from "@/team/TeamWorkspace";
import { CaseList } from "@/components/CaseList";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/list")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { q?: string; sort?: string; status?: string; source?: "local" | "team" } => ({
    ...(s["source"] === "team" || s["source"] === "local" ? { source: s["source"] } : {}),
    ...(typeof s["q"] === "string" ? { q: s["q"] } : {}),
    ...(typeof s["status"] === "string" ? { status: s["status"] } : {}),
    ...(typeof s["sort"] === "string" ? { sort: s["sort"] } : {}),
  }),
  head: () =>
    pageHead(
      "List",
      "Search and sort the historical judgment library, then open a case for side-by-side study.",
    ),
  component: ListPage,
});
function ListPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  if (s.source === "team") return <TeamWorkspace page="triage" />;
  return (
    <>
      <nav aria-label="Judgment library" className="list-page library-switch">
        <Button asChild variant="outline">
          <Link to="/list" search={{ source: "team" }}>
            Open team triage
          </Link>
        </Button>
      </nav>
      <CaseList
        q={s.q ?? ""}
        status={s.status ?? "All"}
        onStatus={(status) => {
          void navigate({ to: ".", search: (prev) => ({ ...prev, status }), resetScroll: false });
        }}
        sort={s.sort ?? "relevance"}
        onQuery={(q) => {
          void navigate({ to: ".", search: (prev) => ({ ...prev, q }), resetScroll: false });
        }}
        onSort={(sort) => {
          void navigate({ to: ".", search: (prev) => ({ ...prev, sort }), resetScroll: false });
        }}
      />
    </>
  );
}
