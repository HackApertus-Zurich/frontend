import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, Sparkles, Undo2 } from "lucide-react";
import type { CaseRecord, Lang } from "@/data/cases";
import {
  applySuggestion,
  editParagraph,
  markReviewed,
  statusLabel,
  undoSuggestion,
  type CaseState,
  type UndoEntry,
} from "@/lib/notebook";
import { suggestRevision, type Suggestion } from "@/lib/apertus";
import { Button } from "@/components/ui/button";

function AutoText({
  value,
  onChange,
  onFocus,
  label,
  selected,
}: {
  value: string;
  onChange: (v: string) => void;
  onFocus: () => void;
  label: string;
  selected: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  }, [value]);
  return (
    <textarea
      ref={ref}
      aria-label={label}
      value={value}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      rows={1}
      className={`w-full resize-none overflow-hidden rounded-2xl bg-transparent px-4 py-3 font-sans text-[1rem] leading-7 outline-hidden ${selected ? "soft-control bg-secondary/50" : "hover:bg-secondary/40"}`}
    />
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { v: T; l: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="glass inline-flex rounded-full p-1 text-sm">
      {options.map((o) => (
        <Button
          variant="ghost"
          key={o.v}
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={`h-auto rounded-full border border-transparent px-5 py-1.5 font-medium ${value === o.v ? "segment-active" : "hover:bg-secondary/50"}`}
        >
          {o.l}
        </Button>
      ))}
    </div>
  );
}

import type { Passage } from "@/lib/evidence";

export function NotebookPane({
  c,
  cs,
  lang,
  setLang,
  update,
  onSource,
  onEvidence,
}: {
  c: CaseRecord;
  cs: CaseState;
  lang: Lang;
  setLang: (l: Lang) => void;
  update: (s: CaseState) => void;
  onEvidence?: (evidence: Passage[]) => void;
  onSource: (id: string) => void;
}) {
  const [sel, setSel] = useState(0);
  const [instruction, setInstruction] = useState("");
  const [pending, setPending] = useState<{ lang: Lang; index: number; s: Suggestion } | null>(null);
  const [loading, setLoading] = useState(false);
  const [undo, setUndo] = useState<UndoEntry | null>(null);
  const [showRef, setShowRef] = useState(false);
  useEffect(() => {
    setSel(0);
    setPending(null);
    setUndo(null);
  }, [c.id]);
  const draft = cs.drafts[lang];
  const awaiting = c.status === "awaiting";

  const ask = async () => {
    setLoading(true);
    try {
      setPending({
        lang,
        index: sel,
        s: await suggestRevision(c, lang, sel, draft.paragraphs[sel] ?? "", instruction),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-[40rem] flex-col px-5 py-7 md:px-8 md:py-8">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Summary language"
          value={lang}
          onChange={setLang}
          options={[
            { v: "de", l: "DE" },
            { v: "fr", l: "FR" },
          ]}
        />
        <span
          data-testid="draft-status"
          className={`glass-chip rounded-full px-3 py-1.5 text-xs font-semibold ${draft.reviewed ? "text-accent" : "text-muted-foreground"}`}
        >
          {statusLabel(draft)}
        </span>
        <Button
          variant="glass"
          onClick={() => setShowRef((v) => !v)}
          aria-pressed={showRef}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <BookOpen className="size-4" /> Reference
        </Button>
      </div>
      {draft.author === "reference" && !awaiting && (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Starting point: Suva reference summary (human-written). Edit freely.
        </p>
      )}
      {showRef && (
        <aside
          className="soft-control mt-5 rounded-3xl bg-secondary/40 px-5 py-4 text-sm"
          lang={lang}
        >
          <p className="mb-2 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
            Suva reference · {lang.toUpperCase()}
          </p>
          {c.summaries[lang].map((p, i) => (
            <p key={i} className="mt-2 font-sans leading-6">
              {p || "—"}
            </p>
          ))}
        </aside>
      )}

      <div className="mt-5 flex-1 space-y-2" lang={lang}>
        {awaiting && (
          <p className="text-sm text-muted-foreground">
            Awaiting processing. You can write a summary manually.
          </p>
        )}
        {draft.paragraphs.map((p, i) => (
          <div key={i}>
            <AutoText
              label={`Summary paragraph ${i + 1}`}
              value={p}
              selected={sel === i}
              onFocus={() => setSel(i)}
              onChange={(v) => update(editParagraph(cs, lang, i, v))}
            />
            {(c.sources[lang][i] ?? []).length > 0 && (
              <div className="flex gap-1.5 px-3 pt-1.5">
                {(c.sources[lang][i] ?? []).map((s) => (
                  <Button
                    variant="glass"
                    key={s}
                    onClick={() => onSource(s)}
                    className="h-auto rounded-full px-2.5 py-0.5 text-xs font-semibold text-accent hover:bg-highlight"
                  >
                    ¶ {s}
                  </Button>
                ))}
              </div>
            )}
            {draft.evidence?.[i]?.length ? (
              <Button variant="glass" onClick={() => onEvidence?.(draft.evidence?.[i] ?? [])}>
                Show source passages
              </Button>
            ) : null}
            {pending && pending.lang === lang && pending.index === i && (
              <div
                className="glass-panel panel-blush mt-3 rounded-3xl p-5"
                role="region"
                aria-label="Apertus proposal"
              >
                <p className="text-[0.65rem] font-bold uppercase tracking-[0.16em] text-accent">
                  {pending.s.demo ? "Demo suggestion" : "Apertus suggestion"}
                </p>
                <p className="mt-2 font-sans leading-7">{pending.s.text}</p>
                {pending.s.sources.length > 0 && (
                  <div className="mt-3 flex gap-1.5">
                    {pending.s.sources.map((s) => (
                      <Button
                        variant="glass"
                        key={s}
                        onClick={() => onSource(s)}
                        className="h-auto rounded-full px-2.5 py-0.5 text-xs font-semibold text-accent"
                      >
                        ¶ {s}
                      </Button>
                    ))}
                  </div>
                )}
                <div className="mt-4 flex gap-2 text-sm">
                  <Button
                    onClick={() => {
                      const r = applySuggestion(cs, lang, i, pending.s.text);
                      update(r.state);
                      setUndo(r.undo);
                      setPending(null);
                    }}
                    className="primary-control rounded-full px-4 py-2 font-semibold"
                  >
                    Apply suggestion
                  </Button>
                  <Button
                    variant="glass"
                    onClick={() => setPending(null)}
                    className="rounded-full px-4 py-2 hover:bg-secondary"
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <label className="mt-8 block text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
        Notes
        <textarea
          value={cs.notes}
          onChange={(e) => update({ ...cs, notes: e.target.value })}
          rows={3}
          className="soft-control mt-2 w-full rounded-2xl bg-transparent px-4 py-3 text-sm font-normal normal-case leading-6 tracking-normal text-foreground outline-hidden"
        />
      </label>

      <div className="glass sticky bottom-3 mt-6 flex flex-wrap items-center gap-2 rounded-[1.75rem] p-2.5 text-sm">
        <input
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          aria-label="Instruction for Apertus"
          placeholder={`Optional instruction for ¶${sel + 1}, e.g. “Clarify the condition the court left open”`}
          className="min-w-0 flex-1 rounded-2xl bg-transparent px-2 py-2 outline-hidden"
        />
        <Button
          onClick={() => void ask()}
          disabled={loading || awaiting}
          className="primary-control inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-semibold disabled:opacity-50"
        >
          <Sparkles className="size-4" /> {loading ? "Thinking…" : "Suggest revision"}
        </Button>
        {undo && undo.lang === lang && (
          <Button
            variant="glass"
            onClick={() => {
              update(undoSuggestion(cs, undo));
              setUndo(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 hover:bg-secondary"
          >
            <Undo2 className="size-4" /> Undo
          </Button>
        )}
        <Button
          variant="glass"
          onClick={() => update(markReviewed(cs, lang))}
          disabled={draft.reviewed}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 disabled:opacity-50"
        >
          <Check className="size-4" /> Mark reviewed
        </Button>
      </div>
    </div>
  );
}
