import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { TeamWorkspace } from "@/team/TeamWorkspace";
import { CasePane } from "@/components/CasePane";
import { NotebookPane, Segmented } from "@/components/NotebookPane";
import { useNotebook } from "@/lib/use-notebook";
import { matches, type Passage } from "@/lib/evidence";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/page-head";
export const Route = createFileRoute("/study")({
  validateSearch: (search: Record<string, unknown>): { caseId?: string } =>
    typeof search["caseId"] === "string" &&
    /^[a-z0-9_]+\/[a-z0-9_/-]+$/i.test(search["caseId"]) &&
    search["caseId"].length <= 80
      ? { caseId: search["caseId"] }
      : {},
  head: () =>
    pageHead(
      "Study",
      "Read the source judgment on the left and edit its German or French summary on the right.",
    ),
  component: Study,
});
function Study() {
  const nb = useNotebook();
  const { caseId } = Route.useSearch();
  if (caseId) return <TeamWorkspace page="detail" caseId={caseId} />;
  return <StudyCase key={nb.current.id + nb.lang} nb={nb} />;
}
function StudyCase({ nb }: { nb: ReturnType<typeof useNotebook> }) {
  const [passages, setPassages] = useState<Passage[]>([]);
  const [proposal, setProposal] = useState<{ text: string; evidence: Passage[] } | null>(null);
  const [message, setMessage] = useState("");
  const source = nb.current.judgment?.map((p) => p.text) ?? [];
  const sourceLanguage = nb.current.sourceLanguage ?? nb.lang;
  const find = (text: string, allowLikely = false) =>
    matches(text, source, sourceLanguage !== nb.lang, sourceLanguage, allowLikely);
  const [view, setView] = useState<"case" | "notebook">("notebook");
  const [hl, setHl] = useState<{ id: string; n: number } | null>(null);
  const onSource = (id: string) => {
    setView("case");
    setHl((h) => ({ id, n: (h?.n ?? 0) + 1 }));
    requestAnimationFrame(() =>
      document
        .getElementById(`para-${id}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };
  const show = (evidence: Passage[]) => {
    setPassages(evidence);
    const first = evidence[0];
    if (first) onSource(String(first.index + 1));
    setMessage(
      first
        ? "Possible source match. Verify the wording in the judgment."
        : "No wording match found in the local judgment.",
    );
  };
  const accept = () => {
    if (!proposal?.text.trim()) return;
    const draft = nb.caseState.drafts[nb.lang];
    nb.update({
      ...nb.caseState,
      drafts: {
        ...nb.caseState.drafts,
        [nb.lang]: {
          ...draft,
          author: "you",
          reviewed: false,
          paragraphs: [...draft.paragraphs, proposal.text.trim()],
          evidence: { ...draft.evidence, [draft.paragraphs.length]: proposal.evidence },
        },
      },
    });
    setProposal(null);
    setMessage("Addition saved to your summary.");
  };
  return (
    <main className="study-main">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Study judgment
          <select
            className="max-w-[65vw] rounded-full bg-popover px-3 py-2 text-xs"
            value={nb.current.id}
            onChange={(event) => nb.select(event.target.value)}
          >
            {nb.cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.id} · {c.title}
              </option>
            ))}
          </select>
        </label>
        <Button asChild variant="outline">
          <Link to="/go">Next review</Link>
        </Button>
      </div>
      <div className="mb-4 flex justify-center md:hidden">
        <Segmented
          label="Pane"
          value={view}
          onChange={setView}
          options={[
            { v: "case", l: "Judgment" },
            { v: "notebook", l: "Summary" },
          ]}
        />
      </div>
      <p role="status" className="mb-2 text-sm text-muted-foreground">
        {message}
      </p>
      <div className="study-grid">
        <section
          aria-label="Case details"
          className={`input-glass study-pane md:block ${view === "case" ? "block" : "hidden"}`}
        >
          <div className="pane-caption">01 / SOURCE JUDGMENT</div>
          <CasePane
            c={nb.current}
            highlight={hl}
            passages={passages}
            onExcerpt={(text, evidence) => {
              setProposal({ text, evidence });
              setPassages(evidence);
              setView("notebook");
              setMessage("Review the selected excerpt before adding it.");
            }}
          />
        </section>
        <section
          aria-label="Notebook"
          className={`output-paper study-pane md:block ${view === "notebook" ? "block" : "hidden"}`}
        >
          <div className="pane-caption">02 / YOUR SUMMARY</div>
          {nb.ready && nb.current.status !== "awaiting" && (
            <section
              className="mx-auto max-w-[40rem] space-y-3 px-5 pt-6 md:px-8"
              aria-label="Source matching"
            >
              <details>
                <summary className="cursor-pointer text-sm font-semibold">
                  Trace reference summary to the judgment
                </summary>
                <div className="mt-2 space-y-2" lang={nb.lang}>
                  {nb.current.summaries[nb.lang].flatMap((text, paragraph) =>
                    Array.from(
                      new Intl.Segmenter(nb.lang, { granularity: "sentence" }).segment(text),
                      ({ segment, index }) => (
                        <button
                          type="button"
                          key={`${paragraph}-${index}`}
                          className="block w-full rounded-2xl px-3 py-2 text-left text-sm hover:bg-secondary focus-visible:ring"
                          onClick={() => show(find(segment, true))}
                        >
                          {segment}
                        </button>
                      ),
                    ),
                  )}
                </div>
              </details>
              <label className="block text-xs font-semibold">
                Propose an addition
                <textarea
                  className="soft-control mt-1 block w-full rounded-2xl p-3 text-sm"
                  value={proposal?.text ?? ""}
                  onChange={(event) => {
                    const text = event.target.value;
                    const evidence = text.trim() ? find(text) : [];
                    setProposal({ text, evidence });
                    setPassages(evidence);
                    setMessage("");
                  }}
                />
              </label>
              {proposal?.text.trim() && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => show(proposal.evidence)}>
                    Show possible sources
                  </Button>
                  <Button onClick={accept}>Accept addition</Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setProposal(null);
                      setPassages([]);
                      setMessage("Proposal discarded.");
                    }}
                  >
                    Discard
                  </Button>
                </div>
              )}
            </section>
          )}
          {nb.ready ? (
            <NotebookPane
              c={nb.current}
              cs={nb.caseState}
              lang={nb.lang}
              setLang={nb.setLang}
              update={nb.update}
              onSource={(id) => {
                setPassages([]);
                onSource(id);
              }}
              onEvidence={show}
            />
          ) : (
            <p className="p-8 text-sm">Loading notebook…</p>
          )}
        </section>
      </div>
    </main>
  );
}
