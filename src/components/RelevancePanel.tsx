import { useEffect, useState } from "react";
import { Check, CircleDot, Minus, X } from "lucide-react";
import { RelevanceGauge } from "@/components/RelevanceGauge";
import {
  DEFAULT_THRESHOLDS,
  TIER_LABEL,
  keyFacts,
  scoringStages,
  tierFor,
  type Check as SignalCheck,
  type Explain,
  type Tier,
  type TriageRow,
} from "@/lib/relevance-explain";

const STATE_TEXT = { yes: "Yes", partial: "Partly", no: "No", against: "Counts against" };
const HOW_OPEN_KEY = "relevance-how-open";

function CheckIcon({ state }: { state: SignalCheck["state"] }) {
  const Icon =
    state === "yes" ? Check : state === "partial" ? CircleDot : state === "against" ? X : Minus;
  return (
    <span className={`why-icon why-icon-${state}`} aria-hidden="true">
      <Icon size={12} strokeWidth={2.75} />
    </span>
  );
}

function Points({ points }: { points?: number | undefined }) {
  if (points === undefined || points === 0)
    return <span className="why-points why-points-zero">0</span>;
  return (
    <span className={`why-points ${points < 0 ? "why-points-neg" : ""}`}>
      {points > 0 ? "+" : "−"}
      {Math.abs(points)}
    </span>
  );
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/**
 * The relevance of a ruling for Suva, laid out for lawyers who read many rulings a day:
 * verdict → key legal issues and facts (scan) → why it matters (read) → decisive passages (evidence)
 * → how the system decided (audit: every stage, point and threshold the backend used).
 */
export function RelevancePanel({
  triage: t,
  explain: x,
  loading = false,
  sourceLanguage,
  onShowPassage,
}: {
  triage: TriageRow | null | undefined;
  explain?: Explain | null | undefined;
  loading?: boolean;
  sourceLanguage?: string | null | undefined;
  onShowPassage?: ((passage: string) => void) | undefined;
}) {
  const [lang, setLang] = useState<"de" | "fr">("de");
  const [howOpen, setHowOpen] = useState(true);
  useEffect(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem(HOW_OPEN_KEY) === "0")
      setHowOpen(false);
  }, []);

  const score = typeof t?.score === "number" ? t.score : null;
  if (loading || score === null || !t) {
    return (
      <section className="rel-panel">
        <div className="rel-verdict">
          <div>
            <h2 className="rel-heading">Relevance to Suva</h2>
            <p className="rel-muted">
              {loading ? "Loading relevance…" : "This ruling has not been scored yet."}
            </p>
          </div>
          <RelevanceGauge score={null} loading={loading} compact />
        </div>
      </section>
    );
  }

  const f = t.features ?? {};
  const th = x?.thresholds ?? DEFAULT_THRESHOLDS;
  const modelTier = (t.tier as Tier) || tierFor(score, th);
  const tier = (t.override_tier as Tier) || modelTier;
  const overridden = Boolean(t.override_tier && t.override_tier !== t.tier);
  const conf = x?.confidence;
  const review = x?.review;
  const topics = t.topics ?? [];
  const facts = keyFacts(t);
  const quotes = t.quotes ?? [];
  const reasonFr = f.reason_fr || null;
  const reason = lang === "fr" && reasonFr ? reasonFr : t.reason;
  const stages = scoringStages(t, x);
  const shownTotal = stages.reduce((sum, s) => sum + (s.points ?? 0), 0);
  const weightsChanged = Math.abs(shownTotal - score) > 0.2;
  const scoredOn = fmtDate(t.updated_at);

  return (
    <section className="rel-panel" aria-labelledby="rel-heading">
      {/* 1 · Verdict */}
      <div className="rel-verdict">
        <div className="min-w-0">
          <h2 id="rel-heading" className="rel-heading">
            Relevance to Suva
          </h2>
          <div className="rel-badges">
            <span className={`rel-tier rel-tier-${tier}`}>
              <span className="rel-dot" aria-hidden="true" />
              {TIER_LABEL[tier] ?? tier}
              {overridden && " · set by a lawyer"}
            </span>
            {conf && (
              <span
                className={`rel-pill ${conf.label === "high" ? "rel-pill-good" : conf.label === "medium" ? "" : "rel-pill-warn"}`}
              >
                Confidence {conf.value}
              </span>
            )}
            {review?.disputed ? (
              <span className="rel-pill rel-pill-warn">Disputed by a reviewer</span>
            ) : review?.double_checked ? (
              <span className="rel-pill rel-pill-good">Double-checked</span>
            ) : review?.verified ? (
              <span className="rel-pill rel-pill-good">Checked by a lawyer</span>
            ) : null}
            {conf?.edge && <span className="rel-pill rel-pill-warn">Edge case</span>}
          </div>
        </div>
        <RelevanceGauge score={score} compact />
      </div>

      {/* 2 · Scan: legal issues and key facts */}
      {topics.length > 0 && (
        <div className="rel-block">
          <h3 className="rel-kicker">Key legal issues</h3>
          <ul className="rel-topics" aria-label="Key legal issues">
            {topics.map((topic) => (
              <li key={topic} lang="de">
                {topic}
              </li>
            ))}
          </ul>
        </div>
      )}
      {facts.length > 0 && (
        <ul className="rel-facts" aria-label="Key facts">
          {facts.map((fact) => (
            <li key={fact.key} className={`rel-fact rel-fact-${fact.state}`}>
              <CheckIcon state={fact.state} />
              <span className="sr-only">{STATE_TEXT[fact.state]}: </span>
              {fact.label}
            </li>
          ))}
        </ul>
      )}

      {/* 3 · Read: why it matters */}
      {reason && (
        <div className="rel-block">
          <div className="rel-row">
            <h3 className="rel-kicker">Why it matters for Suva</h3>
            {reasonFr && (
              <div className="rel-lang" role="group" aria-label="Explanation language">
                {(["de", "fr"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="rel-reason" lang={reasonFr ? lang : "de"}>
            {reason}
          </p>
        </div>
      )}
      {overridden && t.override_note && (
        <p className="rel-note">
          <b>Lawyer's note:</b> {t.override_note}{" "}
          <span className="rel-muted">(model said “{TIER_LABEL[modelTier] ?? modelTier}”)</span>
        </p>
      )}

      {/* 4 · Evidence: decisive passages */}
      {quotes.length > 0 && (
        <div className="rel-block">
          <h3 className="rel-kicker">Decisive passages</h3>
          <div className="rel-quotes">
            {quotes.map((quote, index) => (
              <blockquote key={index} lang={sourceLanguage ?? undefined} translate="no">
                <p>«{quote.passage}»</p>
                <footer>
                  <span>
                    {quote.consideration
                      ? `Consideration ${quote.consideration}`
                      : "Quoted verbatim"}
                    {" · checked against the ruling text"}
                  </span>
                  {onShowPassage && (
                    <button
                      type="button"
                      className="rel-link"
                      onClick={() => onShowPassage(quote.passage)}
                    >
                      Show in judgment →
                    </button>
                  )}
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      )}

      {/* 5 · Audit: how the system decided */}
      <details
        className="rel-how"
        open={howOpen}
        onToggle={(event) => {
          const open = event.currentTarget.open;
          setHowOpen(open);
          window.localStorage.setItem(HOW_OPEN_KEY, open ? "1" : "0");
        }}
      >
        <summary>
          <span className="rel-kicker">How the system decided</span>
          <span className="rel-muted">
            {stages.length === 1 ? "rules only" : `${stages.length} independent checks`} →{" "}
            {score.toFixed(1)}
          </span>
        </summary>

        <ol className="rel-stages">
          <li className={`rel-stage rel-stage-gate ${t.prefilter_pass ? "" : "rel-stage-failed"}`}>
            <div className="rel-stage-head">
              <span className="rel-step">0</span>
              <span className="rel-stage-title">Pre-filter</span>
              <span className="rel-stage-math">{t.prefilter_pass ? "passed" : "not passed"}</span>
            </div>
            <p className="rel-stage-desc">
              {t.prefilter_pass
                ? "A link to accident or disability insurance was found, so Apertus read the full ruling."
                : "No link to accident or disability insurance was found, so the ruling was not sent to Apertus."}
            </p>
          </li>
          {stages.map((stage, index) => (
            <li key={stage.key} className={`rel-stage rel-stage-${stage.key}`}>
              <div className="rel-stage-head">
                <span className="rel-step">{index + 1}</span>
                <span className="rel-stage-title">{stage.title}</span>
                {stage.value !== null && (
                  <span className="rel-stage-math">
                    {t.prefilter_pass
                      ? `${Math.round(stage.value)}/100 × ${stage.weight} = `
                      : `${Math.round(stage.value)}/100, capped at 20 → `}
                    <b>{stage.points?.toFixed(1)}</b>
                  </span>
                )}
              </div>
              <p className="rel-stage-desc">{stage.description}</p>
              {stage.checks.length > 0 && (
                <ul className="rel-checks">
                  {stage.checks.map((check) => (
                    <li key={check.key} className={`rel-check rel-check-${check.state}`}>
                      <CheckIcon state={check.state} />
                      <span className="sr-only">{STATE_TEXT[check.state]}: </span>
                      <span className="rel-check-body">
                        <span>{check.label}</span>
                        {check.chips && check.chips.length > 0 && (
                          <span className="rel-keywords" lang="de">
                            {check.chips.map((chip) => (
                              <mark key={chip}>{chip}</mark>
                            ))}
                          </span>
                        )}
                        {check.detail && <span className="rel-check-detail">{check.detail}</span>}
                      </span>
                      {stage.key === "rules" && <Points points={check.points} />}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>

        <div className="rel-total">
          <span>
            {stages.length > 1
              ? `${stages.map((s) => s.points?.toFixed(1)).join(" + ")} = `
              : "Score "}
            <b>{weightsChanged ? shownTotal.toFixed(1) : score.toFixed(1)}</b>
          </span>
          <span className={`rel-tier rel-tier-${modelTier}`}>
            {TIER_LABEL[modelTier] ?? modelTier}
          </span>
        </div>
        <p className="rel-stage-desc">
          Cutoffs: highly relevant from {th.high}, moderately relevant from {th.moderate}.
          {weightsChanged &&
            ` Stored score ${score.toFixed(1)}; the sum above uses today's weights.`}
        </p>

        {conf && (
          <div className="rel-conf">
            <p>
              <b>Confidence {conf.value}/100</b> = half{" "}
              {typeof t.llm_score === "number"
                ? `agreement between Apertus and the rules (${Math.round(conf.agreement * 100)} %)`
                : `a fixed ${Math.round(conf.agreement * 100)} % because Apertus did not assess it`}{" "}
              + half distance from the nearest cutoff ({conf.margin} points; full from 12).
            </p>
            {conf.flags.length > 0 && (
              <p className="rel-edge">Please check: {conf.flags.join(" · ")}</p>
            )}
          </div>
        )}

        <p className="rel-provenance">
          {t.model && t.model !== "rules" ? `Scored by ${t.model}` : "Scored by the rules"}
          {scoredOn && ` on ${scoredOn}`}. Weights, cutoffs and terms can be adjusted in Settings.
        </p>
      </details>
    </section>
  );
}
