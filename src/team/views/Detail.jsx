import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { matches } from "@/lib/evidence";
import { api, fmtDate, getUser } from "../api.js";
import { Check, Dial, Paragraphs, TierChip } from "../components.jsx";
import { ConfidenceChip, History, ReviewPanel, ScoreExplain } from "../explain.jsx";

function highlight(text, quotes) {
  if (!text) return [];
  const marks = (quotes || []).map((q) => q.passage.slice(0, 80)).filter(Boolean);
  if (!marks.length) return [text];
  const norm = text;
  let i = 0;
  const positions = marks
    .map((m) => ({ m, at: norm.replace(/\s+/g, " ").indexOf(m) }))
    .filter((p) => p.at >= 0);
  if (!positions.length) return [text];
  // map normalised positions back onto the raw text by searching a whitespace-tolerant regex
  const out = [];
  let rest = text;
  for (const { m } of positions) {
    const re = new RegExp(
      m
        .split(/\s+/)
        .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("\\s+"),
    );
    const hit = rest.match(re);
    if (!hit) continue;
    out.push(rest.slice(0, hit.index));
    out.push(<mark key={i++}>{hit[0]}</mark>);
    rest = rest.slice(hit.index + hit[0].length);
  }
  out.push(rest);
  return out;
}

export default function Detail({ caseId, notify }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState("");
  const [layout, setLayout] = useState("both");
  const [edit, setEdit] = useState(false);
  const [de, setDe] = useState("");
  const [fr, setFr] = useState("");
  const [instruction, setInstruction] = useState("");
  const [reasonLang, setReasonLang] = useState("de");
  const [ovTier, setOvTier] = useState("");
  const [ovNote, setOvNote] = useState("");
  const [showText, setShowText] = useState(true);
  const [error, setError] = useState("");
  const [trace, setTrace] = useState([]);
  const [traceMessage, setTraceMessage] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const sourceReader = useRef(null);
  const [x, setX] = useState(null);
  const [comment, setComment] = useState("");
  const path = caseId.split("/").map(encodeURIComponent).join("/");

  const load = () =>
    api
      .get(`/api/rulings/${path}`)
      .then((x) => {
        setError("");
        setD(x);
        setDe(x.summary?.summary_de || "");
        setFr(x.summary?.summary_fr || "");
        setOvTier(x.triage?.override_tier || "");
        setOvNote(x.triage?.override_note || "");
      })
      .catch((e) => setError(e.message));
  const loadX = () =>
    api
      .get(`/api/explain/${path}`)
      .then(setX)
      .catch(() => setX(null));
  useEffect(() => {
    load();
    loadX();
  }, [caseId]);

  const t = d?.triage || {};
  const s = d?.summary;
  const r = d?.ruling || {};
  const tier = t.override_tier || t.tier;
  const hasText = Boolean(r.text?.trim());
  const paragraphs = useMemo(() => (r.text || "").split(/\n{2,}/).filter(Boolean), [r.text]);
  const body = useMemo(() => highlight(r.text, t.quotes), [r.text, t.quotes]);

  const locate = (sentence, lang) => {
    const evidence = matches(
      sentence,
      paragraphs,
      Boolean(r.language && r.language !== lang),
      r.language || lang,
      true,
    );
    setTrace(evidence);
    setTraceMessage(
      evidence.length
        ? "Possible matches highlighted in the judgment."
        : "No matching wording found in the judgment.",
    );
    if (evidence.length) {
      setShowText(true);
      requestAnimationFrame(() =>
        sourceReader.current
          ?.querySelector(`[data-passage="${evidence[0].index}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
      );
    }
  };
  const selectExcerpt = () => {
    const selection = window.getSelection();
    if (
      selection?.anchorNode &&
      selection.focusNode &&
      sourceReader.current?.contains(selection.anchorNode) &&
      sourceReader.current.contains(selection.focusNode)
    ) {
      setExcerpt(selection.toString().trim());
    }
  };
  const append = (lang) => {
    if (!excerpt || !s) return;
    const add = (value) => [value.trim(), excerpt].filter(Boolean).join("\n\n");
    if (lang === "de") setDe(add);
    else setFr(add);
    setLayout(lang);
    setEdit(true);
    setExcerpt("");
    setShowText(true);
    notify("Excerpt added to the editor. Save to update the draft.");
  };
  const traceSummary = (value, lang) =>
    hasText &&
    value && (
      <details className="trace-summary">
        <summary>Trace {lang.toUpperCase()} wording to judgment</summary>
        {Array.from(
          new Intl.Segmenter(lang, { granularity: "sentence" }).segment(value),
          ({ segment, index }) => (
            <button
              key={index}
              type="button"
              className="source-match"
              onClick={() => locate(segment, lang)}
            >
              {segment}
            </button>
          ),
        )}
      </details>
    );

  const summarise = async () => {
    setBusy("sum");
    try {
      await api.post(`/api/summarise/${path}`, { instruction });
      await load();
      notify("Summary created");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy("");
    }
  };
  const save = async (approve) => {
    setBusy("save");
    try {
      await api.put(`/api/summary/${path}`, {
        summary_de: de,
        summary_fr: fr,
        approve,
        user: getUser(),
        comment,
      });
      setEdit(false);
      setComment("");
      await load();
      loadX();
      notify(approve ? "Approved – now used as a style example" : "Saved");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy("");
    }
  };
  const saveOverride = async () => {
    try {
      await api.put(`/api/triage/${path}`, { tier: ovTier || null, note: ovNote, user: getUser() });
      await load();
      loadX();
      notify("Tier saved – it will guide future scoring");
    } catch (e) {
      notify(e.message);
    }
  };

  if (error && !d)
    return (
      <div className="card empty" role="alert">
        <p>{error}</p>
        <button className="btn" onClick={load}>
          Retry
        </button>{" "}
        <Link to="/list" search={{ source: "team" }}>
          Back to team triage
        </Link>
      </div>
    );
  if (!d) return <div className="card empty">Loading {caseId}…</div>;
  const f = t.features || {};
  const reasonFr = f.reason_fr;

  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <Link to="/list" search={{ source: "team" }} className="faint">
            ← Back to team triage
          </Link>
          <h2 style={{ marginTop: 6 }}>
            <span className="case" style={{ fontSize: 22 }}>
              {caseId}
            </span>
          </h2>
          <div className="muted">
            Decided {fmtDate(r.decision_date)} · published {fmtDate(r.publication_date)}{" "}
            {r.legal_field ? `· ${r.legal_field}` : ""} {r.subject ? `· ${r.subject}` : ""}
          </div>
        </div>
        <div className="row">
          {r.url && (
            <a className="btn" href={r.url} target="_blank" rel="noreferrer">
              Original on bger.ch
            </a>
          )}
          {s && (
            <a
              className="btn"
              href={`/api/export/summary/${path}`}
              target="_blank"
              rel="noreferrer"
            >
              Export (Suva format)
            </a>
          )}
        </div>
      </div>

      <div className="grid detail-grid" style={{ marginTop: 18 }}>
        <div className="stack team-explanation">
          <div className="card">
            <div className="row" style={{ gap: 18 }}>
              <Dial score={t.score} tier={tier} />
              <div className="stack" style={{ marginTop: 0 }}>
                <TierChip tier={tier} override={!!t.override_tier} />
                <ConfidenceChip c={x?.confidence} />
                <div className="faint">
                  Model {t.llm_score != null ? Math.round(t.llm_score) : "–"} · rules{" "}
                  {f.feature_score != null ? Math.round(f.feature_score) : "–"} · similarity{" "}
                  {f.sim_score != null ? Math.round(f.sim_score) : "–"}
                </div>
              </div>
            </div>
            <div className="row spread" style={{ marginTop: 16 }}>
              <h3>Why relevant?</h3>
              {reasonFr && (
                <div className="tabs">
                  <button
                    className={`btn sm ${reasonLang === "de" ? "active" : ""}`}
                    onClick={() => setReasonLang("de")}
                  >
                    DE
                  </button>
                  <button
                    className={`btn sm ${reasonLang === "fr" ? "active" : ""}`}
                    onClick={() => setReasonLang("fr")}
                  >
                    FR
                  </button>
                </div>
              )}
            </div>
            <p>{reasonLang === "fr" && reasonFr ? reasonFr : t.reason}</p>
            {(t.quotes || []).map((q, i) => (
              <div className="quote" key={i}>
                «{q.passage}»{" "}
                {q.consideration && <span className="faint">(E. {q.consideration})</span>}
              </div>
            ))}
            <div style={{ marginTop: 8 }}>
              {(t.topics || []).map((x) => (
                <span key={x} className="tag">
                  {x}
                </span>
              ))}
            </div>
            <dl className="kv" style={{ marginTop: 14 }}>
              <dt>Suva is party</dt>
              <dd>{f.suva_party ? "yes" : "no"}</dd>
              <dt>UVG/UVV articles</dt>
              <dd>{f.uvg_articles ?? "–"}</dd>
              <dt>Chamber</dt>
              <dd>{f.chamber || "–"}</dd>
              <dt>Pre-filter</dt>
              <dd>{t.prefilter_pass ? "passed" : "not passed"}</dd>
            </dl>
          </div>

          <ScoreExplain x={x} />

          <div className="card stack">
            <h3>Correct the tier</h3>
            <div className="faint">
              Your correction and reason are used as guidance in future scoring.
            </div>
            <select value={ovTier} onChange={(e) => setOvTier(e.target.value)}>
              <option value="">Keep model tier</option>
              <option value="high">Highly relevant</option>
              <option value="moderate">Moderate</option>
              <option value="low">Low</option>
            </select>
            <input
              placeholder="Reason (e.g. 'change of practice on Art. 6 para. 2 UVG')"
              value={ovNote}
              onChange={(e) => setOvNote(e.target.value)}
            />
            <button className="btn" onClick={saveOverride}>
              Save
            </button>
          </div>

          <ReviewPanel path={path} review={x?.review} tier={tier} onDone={loadX} notify={notify} />
          <History items={x?.history} />
        </div>

        <div className="stack team-study">
          <div className="card team-summary">
            <div className="row spread">
              <h3>
                Summary {s?.status === "approved" && <span className="badge-ok">· approved</span>}
              </h3>
              <div className="row">
                <div className="tabs">
                  {[
                    ["both", "DE | FR"],
                    ["de", "German"],
                    ["fr", "French"],
                  ].map(([k, l]) => (
                    <button
                      key={k}
                      className={`btn sm ${layout === k ? "active" : ""}`}
                      onClick={() => setLayout(k)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                {s && !edit && (
                  <button className="btn sm" onClick={() => setEdit(true)}>
                    Edit
                  </button>
                )}
              </div>
            </div>
            {!s && !busy && (
              <div className="empty">
                No summary yet.
                <br />
                <br />
                <button className="btn primary" disabled={!hasText} onClick={summarise}>
                  Write German and French
                </button>
              </div>
            )}
            {busy === "sum" && (
              <div className="empty">
                Apertus is writing the German and French versions… (about 1 minute)
              </div>
            )}
            {s && busy !== "sum" && (
              <>
                <div className="row" style={{ margin: "8px 0 14px" }}>
                  <Check report={s.checks?.de} lang="de" />{" "}
                  <Check report={s.checks?.fr} lang="fr" />
                </div>
                <div className={`grid ${layout === "both" ? "g2" : ""}`}>
                  {(layout === "both" || layout === "de") && (
                    <div className="inset">
                      <div className="faint" style={{ marginBottom: 6 }}>
                        Text DE
                      </div>
                      {edit ? (
                        <textarea value={de} onChange={(e) => setDe(e.target.value)} />
                      ) : (
                        <>
                          <Paragraphs text={s.summary_de} />
                          {traceSummary(s.summary_de, "de")}
                        </>
                      )}
                    </div>
                  )}
                  {(layout === "both" || layout === "fr") && (
                    <div className="inset">
                      <div className="faint" style={{ marginBottom: 6 }}>
                        Text FR
                      </div>
                      {edit ? (
                        <textarea value={fr} onChange={(e) => setFr(e.target.value)} />
                      ) : (
                        <>
                          <Paragraphs text={s.summary_fr} />
                          {traceSummary(s.summary_fr, "fr")}
                        </>
                      )}
                    </div>
                  )}
                </div>
                <div className="row spread" style={{ marginTop: 16 }}>
                  <div className="row">
                    <input
                      placeholder="Instruction, e.g. 'shorter' or 'focus on E. 4'"
                      value={instruction}
                      onChange={(e) => setInstruction(e.target.value)}
                      style={{ minWidth: 280 }}
                    />
                    <button className="btn" disabled={!!busy || !hasText} onClick={summarise}>
                      Regenerate
                    </button>
                  </div>
                  <div className="row">
                    <input
                      placeholder="Comment on edit / approval"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      style={{ minWidth: 220 }}
                    />
                    {edit && (
                      <button
                        className="btn"
                        onClick={() => {
                          setEdit(false);
                          setDe(s.summary_de);
                          setFr(s.summary_fr);
                        }}
                      >
                        Cancel
                      </button>
                    )}
                    {edit && (
                      <button className="btn" disabled={!!busy} onClick={() => save(false)}>
                        Save
                      </button>
                    )}
                    <button className="btn primary" disabled={!!busy} onClick={() => save(true)}>
                      Approve
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {d.suva_example && d.suva_example.source === "suva" && (
            <div className="card">
              <h3>Suva's own summary (reference)</h3>
              <div className="faint">{d.suva_example.author}</div>
              <div className={`grid ${layout === "both" ? "g2" : ""}`} style={{ marginTop: 10 }}>
                {layout !== "fr" && (
                  <div className="inset">
                    <Paragraphs text={d.suva_example.text_de} />
                  </div>
                )}
                {layout !== "de" && (
                  <div className="inset">
                    <Paragraphs text={d.suva_example.text_fr} />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="card team-source">
            <div className="row spread">
              <h3>Original ruling {r.language ? `(${r.language.toUpperCase()})` : ""}</h3>
              {hasText && (
                <button className="btn sm" onClick={() => setShowText(!showText)}>
                  {showText ? "Collapse" : "Show full text"}
                </button>
              )}
            </div>
            <p className="faint">
              {hasText
                ? "Select text to propose an excerpt for a draft. Quoted passages are highlighted."
                : "This judgment was imported from the triage export. Its full text is unavailable locally."}
            </p>
            <p className="faint" role="status">
              {traceMessage}
            </p>
            {trace.length > 0 && (
              <button
                className="btn sm"
                onClick={() => {
                  setTrace([]);
                  setTraceMessage("");
                }}
              >
                Clear matches
              </button>
            )}
            {excerpt && s && (
              <div className="inset mt-3">
                <p className="faint">Selected excerpt</p>
                <blockquote className="quote">{excerpt}</blockquote>
                <div className="row">
                  <button className="btn sm" onClick={() => append("de")}>
                    Add to DE editor
                  </button>
                  <button className="btn sm" onClick={() => append("fr")}>
                    Add to FR editor
                  </button>
                  <button className="btn sm" onClick={() => setExcerpt("")}>
                    Discard
                  </button>
                </div>
              </div>
            )}
            {showText && hasText && (
              <div
                ref={sourceReader}
                className="inset source"
                style={{ marginTop: 12 }}
                lang={r.language}
                tabIndex={0}
                aria-label="Full judgment"
                onPointerUp={selectExcerpt}
                onKeyUp={(e) => {
                  if (e.shiftKey) selectExcerpt();
                }}
              >
                {trace.length
                  ? paragraphs.map((paragraph, index) => {
                      const hits = trace.filter((passage) => passage.index === index);
                      return (
                        <p key={index} data-passage={index}>
                          {hits.length
                            ? highlight(
                                paragraph,
                                hits.map((hit) => ({ passage: hit.quote })),
                              )
                            : paragraph}
                        </p>
                      );
                    })
                  : body}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
