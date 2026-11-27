import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useNotebook } from "@/lib/use-notebook";
import { api } from "@/team/api";

type Excerpt = { before: string; match: string; after: string };
type SearchHit = { case_id: string; title: string | null; excerpt: Excerpt | null };
const fold = (text: string) => text.toLocaleLowerCase().replaceAll("ß", "ss");

function localExcerpt(fields: string[], terms: string[]) {
  for (const field of fields) {
    const text = field.replace(/\s+/g, " ").trim();
    for (const term of terms) {
      const position = fold(text).indexOf(term);
      if (position < 0) continue;
      // Match offsets in the displayed text, including characters that expand when folded.
      const characters = Array.from(text);
      let offset = 0;
      let start = 0;
      let end = 0;
      for (const character of characters) {
        if (offset < position) start += character.length;
        if (offset < position + term.length) end += character.length;
        else break;
        offset += fold(character).length;
      }
      return {
        before: (start > 48 ? "…" : "") + text.slice(Math.max(0, start - 48), start),
        match: text.slice(start, end),
        after: text.slice(end, end + 72) + (end + 72 < text.length ? "…" : ""),
      };
    }
  }
  return null;
}

export function JudgmentSearch() {
  const nb = useNotebook();
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [response, setResponse] = useState<{ query: string; hits: SearchHit[]; failed: boolean }>();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const resultsId = useId();
  const query = value.trim();
  const open = focused && query.length >= 2;
  const current = response?.query === query ? response : undefined;

  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const hits: SearchHit[] = await api.get(
          `/api/search?q=${encodeURIComponent(query)}`,
          request.signal,
        );
        if (!request.signal.aborted) setResponse({ query, hits, failed: false });
      } catch {
        if (!request.signal.aborted) setResponse({ query, hits: [], failed: true });
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      request.abort();
    };
  }, [open, query]);

  const terms = fold(query).split(/\s+/);
  const local = open
    ? nb.cases
        .flatMap((c) => {
          const fields = [
            ...(c.judgment ?? []).map(({ text }) => text),
            ...c.summaries.de,
            ...c.summaries.fr,
            c.title,
            c.sourceTitle ?? "",
            c.id,
          ];
          const corpus = fold(fields.join(" "));
          if (!terms.every((term) => corpus.includes(term))) return [];
          const excerpt = localExcerpt(fields, [terms.join(" "), ...terms]);
          return [{ id: c.id, title: c.title, team: false, excerpt }];
        })
        .slice(0, 6)
    : [];
  const results = [
    ...(current?.hits ?? []).map((hit) => ({
      id: hit.case_id,
      title: hit.title,
      excerpt: hit.excerpt,
      team: true,
    })),
    ...local,
  ];

  function select(result: (typeof results)[number]) {
    setFocused(false);
    setValue("");
    void navigate({
      to: "/list",
      search: { source: result.team ? "team" : "local", caseId: result.id },
    });
  }

  return (
    <form
      role="search"
      className="header-search relative min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        if (results[0]) select(results[0]);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          input.current?.focus();
          setFocused(false);
        }
      }}
    >
      <label className="soft-control flex min-h-9 min-w-0 items-center gap-2 rounded-full px-3">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          aria-label="Search judgments and summaries"
          aria-controls={open ? resultsId : undefined}
          value={value}
          maxLength={160}
          autoComplete="off"
          onFocus={() => setFocused(true)}
          onChange={(event) => {
            setValue(event.target.value);
            setFocused(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && open && results.length) {
              event.preventDefault();
              list.current?.querySelector("button")?.focus();
            }
          }}
          placeholder="Search judgments"
          className="w-full min-w-0 bg-transparent py-1 text-sm focus-visible:outline-none"
        />
      </label>
      {open && (
        <div id={resultsId} className="glass-dialog header-search-results rounded-2xl p-2">
          <ul ref={list} aria-label="Search results" className="max-h-72 overflow-auto">
            {results.map((result) => (
              <li key={`${result.team}-${result.id}`}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(result)}
                  className="block w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-secondary focus-visible:bg-secondary"
                >
                  <span className="block font-mono text-xs text-muted-foreground">
                    {result.id} · {result.team ? "Team" : "Historical library"}
                  </span>
                  {result.title ?? "Federal Supreme Court judgment"}
                  {result.excerpt && (
                    <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                      {result.excerpt.before}
                      <mark className="rounded bg-highlight px-0.5 font-semibold text-foreground">
                        {result.excerpt.match}
                      </mark>
                      {result.excerpt.after}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="px-3 py-2 text-xs text-muted-foreground">
            {!current
              ? "Searching team judgments…"
              : current.failed
                ? "Team search is unavailable. Historical library results are still available."
                : results.length
                  ? `${results.length} results shown`
                  : "No matching judgments."}
          </p>
        </div>
      )}
    </form>
  );
}
