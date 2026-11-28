import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { Check, CircleDot, Minus, X } from "lucide-react";
import { RelevanceGauge } from "@/components/RelevanceGauge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DEFAULT_THRESHOLDS,
  HINTS,
  TIER_LABEL,
  keyFacts,
  legalIssues,
  scoringStages,
  tierFor,
  type Check as SignalCheck,
  type Explain,
  type Stage,
  type Tier,
  type TriageRow,
} from "@/lib/relevance-explain";

const STATE_TEXT = { yes: "Yes", partial: "Partly", no: "No", against: "Counts against" };
const HOW_OPEN_KEY = "relevance-how-open";

function CheckIcon({ state }: { state: SignalCheck["state"] }) {
  const Icon =
    state === "yes" ? Check : state === "partial" ? CircleDot : state === "against" ? X : Minus;
  return (
    <span className={`why-icon why-icon-${state}`} role="img" aria-label={STATE_TEXT[state]}>
      <Icon size={12} strokeWidth={2.75} aria-hidden="true" />
    </span>
  );
}

function Points({ points }: { points?: number | undefined }) {
  return (
    <Hint text={HINTS.points}>
      <span className="rel-hint-plain" tabIndex={0}>
        <PointsValue points={points} />
      </span>
    </Hint>
  );
}

function PointsValue({ points }: { points?: number | undefined }) {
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

const n1 = (v: number | null | undefined) => (typeof v === "number" ? v.toFixed(1) : "–");
const n0 = (v: number | null | undefined) => (typeof v === "number" ? String(Math.round(v)) : "–");

/** Hover (or keyboard focus) hint that explains what a field means. */
function Hint({ text, children }: { text?: string | undefined; children: ReactElement }) {
  if (!text) return children;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top" className="rel-hint-content">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}

/** "How is this calculated?": a closed-by-default explanation under each number. */
function Explainer({ children }: { children: ReactNode }) {
  return (
    <details className="rel-explain">
      <summary>How is this calculated?</summary>
      <div className="rel-explain-body">{children}</div>
    </details>
  );
}

function passReason(t: TriageRow): string {
  const f = t.features ?? {};
  if (!t.prefilter_pass) return "Here none of these applied.";
  if (f.chamber === "8C") return "Here: decided by chamber 8C.";
  if (f.chamber === "9C" || f.iv_field) return "Here: a disability-insurance case.";
  if (f.suva_party) return "Here: Suva is a party.";
  if (f.field_hit) return "Here: the legal field is accident insurance.";
  if ((f.uvg_articles ?? 0) > 0) return "Here: a UVG/UVV article is cited.";
  return "Here: a related chamber with enough insurance-law terms.";
}

function StageExplanation({ stage, t, ruleSum }: { stage: Stage; t: TriageRow; ruleSum: string }) {
  const f = t.features ?? {};
  const pct = Math.round(stage.weight * 100);
  const max = Math.round(stage.weight * 100);
  if (stage.key === "rules") {
    return (
      <Explainer>
        <p>
          Each check above adds or removes a fixed number of points. The points are added up and
          kept between 0 and 100.
        </p>
        <p className="rel-math">
          {ruleSum} = <b>{n0(stage.value)}</b> of 100
        </p>
        {t.prefilter_pass ? (
          <>
            <p>
              The rule checks are simple and fully predictable, so they count for {pct} % of the
              score (at most {max} points):
            </p>
            <p className="rel-math">
              {n0(stage.value)} × {stage.weight} = <b>{n1(stage.points)}</b> points
            </p>
          </>
        ) : (
          <p>
            Because the ruling did not pass the pre-filter, the rule checks alone decide and the
            score is capped at 20: min({n0(stage.value)}, 20) = <b>{n1(stage.points)}</b>.
          </p>
        )}
      </Explainer>
    );
  }
  if (stage.key === "model") {
    const ratings = [f.llm_overall, f.topic_fit, f.guidance].filter(
      (v): v is number => typeof v === "number",
    );
    return (
      <Explainer>
        <p>
          Apertus is the Swiss open language model{t.model ? ` (here ${t.model})` : ""}. It reads
          the facts, the reasons and the outcome of the ruling together with instructions that
          describe which rulings Suva selects. These instructions were distilled from Suva's 60
          relevant rulings of Q4 2025 and Q1 2026. It gives three ratings from 0 to 100:
        </p>
        <ul>
          <li>
            <b>Overall relevance for Suva:</b> {n0(f.llm_overall)}
          </li>
          <li>
            <b>Fit with Suva practice:</b> {n0(f.topic_fit)}. How directly the ruling concerns
            Suva's work: UVG benefits, causality, disability assessment, evidence, objection and
            ATSG procedure, Suva as a party.
          </li>
          <li>
            <b>Guidance value:</b> {n0(f.guidance)}. 80–100: a new or clarified legal question;
            40–79: settled principles applied to a typical case; below 40: routine.
          </li>
        </ul>
        <p>Apertus' score is the average of the three ratings:</p>
        <p className="rel-math">
          ({ratings.map(n0).join(" + ")}) / {ratings.length} = <b>{n0(stage.value)}</b>
        </p>
        <p>
          It counts for {pct} % of the score (at most {max} points):
        </p>
        <p className="rel-math">
          {n0(stage.value)} × {stage.weight} = <b>{n1(stage.points)}</b> points
        </p>
        <p>
          Apertus has to quote the ruling word for word. Quotes that cannot be found in the ruling
          text are discarded, so every passage shown above is real.
        </p>
      </Explainer>
    );
  }
  return (
    <Explainer>
      <p>
        The text of the ruling is compared with the rulings Suva selected and summarised in the
        past. The comparison uses BM25, a standard search method that rewards shared and rare legal
        terms.
      </p>
      {typeof f.similarity === "number" && (
        <>
          <p>
            The closest past Suva ruling scores {n1(f.similarity)}. A close match usually scores
            20–30, so the value is multiplied by 4 and capped at 100:
          </p>
          <p className="rel-math">
            min(100, {n1(f.similarity)} × 4) = <b>{n0(stage.value)}</b>
          </p>
        </>
      )}
      <p>
        It counts for {pct} % of the score (at most {max} points):
      </p>
      <p className="rel-math">
        {n0(stage.value)} × {stage.weight} = <b>{n1(stage.points)}</b> points
      </p>
    </Explainer>
  );
}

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
  const topics = legalIssues(t.topics, f);
  const facts = keyFacts(t);
  const quotes = t.quotes ?? [];
  const reasonFr = f.reason_fr || null;
  const reason = lang === "fr" && reasonFr ? reasonFr : t.reason;
  const stages = scoringStages(t, x);
  const shownTotal = stages.reduce((sum, s) => sum + (s.points ?? 0), 0);
  const weightsChanged = Math.abs(shownTotal - score) > 0.2;
  const scoredOn = fmtDate(t.updated_at);
  const rulePoints = (stages.find((s) => s.key === "rules")?.checks ?? [])
    .map((c) => c.points ?? 0)
    .filter((v) => v !== 0);
  const ruleSum = rulePoints.length
    ? rulePoints
        .map((v, i) => (i === 0 ? String(v) : v < 0 ? `− ${Math.abs(v)}` : `+ ${v}`))
        .join(" ")
    : "0";

  const tierHint = (t2: string) =>
    t2 === "high"
      ? `Score of ${th.high} or more: Suva should know and summarise this ruling.`
      : t2 === "moderate"
        ? `Score from ${th.moderate} to below ${th.high}: worth a look; summarise it if it fits current cases.`
        : `Score below ${th.moderate}: normally no action needed.`;

  return (
    <TooltipProvider delayDuration={200}>
      <section className="rel-panel" aria-labelledby="rel-heading">
        {/* 1 · Verdict */}
        <div className="rel-verdict">
          <div className="min-w-0">
            <h2 id="rel-heading" className="rel-heading">
              Relevance to Suva
            </h2>
            <div className="rel-badges">
              <Hint text={overridden ? `${tierHint(tier)} ${HINTS.override}` : tierHint(tier)}>
                <span className={`rel-tier rel-tier-${tier} rel-hint`} tabIndex={0}>
                  <span className="rel-dot" aria-hidden="true" />
                  {TIER_LABEL[tier] ?? tier}
                  {overridden && " · set by a lawyer"}
                </span>
              </Hint>
              {conf && (
                <Hint text={HINTS.confidence}>
                  <span
                    tabIndex={0}
                    className={`rel-pill rel-hint ${conf.label === "high" ? "rel-pill-good" : conf.label === "medium" ? "" : "rel-pill-warn"}`}
                  >
                    Confidence {conf.value}
                  </span>
                </Hint>
              )}
              {review?.disputed ? (
                <Hint text={HINTS.disputed}>
                  <span className="rel-pill rel-pill-warn rel-hint" tabIndex={0}>
                    Disputed by a reviewer
                  </span>
                </Hint>
              ) : review?.double_checked ? (
                <Hint text={HINTS.doubleChecked}>
                  <span className="rel-pill rel-pill-good rel-hint" tabIndex={0}>
                    Double-checked
                  </span>
                </Hint>
              ) : review?.verified ? (
                <Hint text={HINTS.verified}>
                  <span className="rel-pill rel-pill-good rel-hint" tabIndex={0}>
                    Checked by a lawyer
                  </span>
                </Hint>
              ) : null}
              {conf?.edge && (
                <Hint text={HINTS.edge}>
                  <span className="rel-pill rel-pill-warn rel-hint" tabIndex={0}>
                    Edge case
                  </span>
                </Hint>
              )}
            </div>
          </div>
          <Hint text={HINTS.score}>
            <span className="rel-hint-plain" tabIndex={0}>
              <RelevanceGauge score={score} compact />
            </span>
          </Hint>
        </div>

        {/* 2 · Scan: legal issues and key facts */}
        {topics.length > 0 && (
          <div className="rel-block">
            <Hint text={HINTS.issues}>
              <h3 className="rel-kicker rel-hint" tabIndex={0}>
                Key legal issues
              </h3>
            </Hint>
            <ul className="rel-topics" aria-label="Key legal issues">
              {topics.map((topic) => (
                <Hint key={topic} text={HINTS.issue}>
                  <li lang="de">{topic}</li>
                </Hint>
              ))}
            </ul>
          </div>
        )}
        {facts.length > 0 && (
          <ul className="rel-facts" aria-label="Key facts">
            {facts.map((fact) => (
              <Hint key={fact.key} text={fact.hint}>
                <li className={`rel-fact rel-fact-${fact.state} rel-hint`} tabIndex={0}>
                  <CheckIcon state={fact.state} />
                  {fact.label}
                </li>
              </Hint>
            ))}
          </ul>
        )}

        {/* 3 · Read: why it matters */}
        {reason && (
          <div className="rel-block">
            <div className="rel-row">
              <Hint text={HINTS.why}>
                <h3 className="rel-kicker rel-hint" tabIndex={0}>
                  Why it matters for Suva
                </h3>
              </Hint>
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
            <Hint text={HINTS.passages}>
              <h3 className="rel-kicker rel-hint" tabIndex={0}>
                Decisive passages
              </h3>
            </Hint>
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

          <p className="rel-how-intro">
            {t.prefilter_pass ? (
              <>
                The score from 0 to 100 combines three independent assessments of the ruling, always
                with the same formula:{" "}
                <span className="rel-math-inline">
                  Score = {stages.find((s) => s.key === "model")?.weight ?? 0} × Apertus +{" "}
                  {stages.find((s) => s.key === "rules")?.weight} × rule checks +{" "}
                  {stages.find((s) => s.key === "sim")?.weight} × similarity
                </span>
                .
              </>
            ) : (
              <>
                This ruling did not pass the pre-filter, so only the rule checks count, capped at 20
                points.
              </>
            )}{" "}
            Click <i>How is this calculated?</i> under any step to follow the numbers.
          </p>

          <ol className="rel-stages">
            <li
              className={`rel-stage rel-stage-gate ${t.prefilter_pass ? "" : "rel-stage-failed"}`}
            >
              <div className="rel-stage-head">
                <span className="rel-step">0</span>
                <Hint text={HINTS.stage.gate}>
                  <span className="rel-stage-title rel-hint" tabIndex={0}>
                    Pre-filter
                  </span>
                </Hint>
                <span className="rel-stage-math">{t.prefilter_pass ? "passed" : "not passed"}</span>
              </div>
              <p className="rel-stage-desc">
                {t.prefilter_pass
                  ? "A link to accident or disability insurance was found, so Apertus read the full ruling."
                  : "No link to accident or disability insurance was found, so the ruling was not sent to Apertus."}
              </p>
              <Explainer>
                <p>
                  Every new Federal Court ruling goes through this fast screen before any AI is
                  used. A ruling passes if any of these is true:
                </p>
                <ul>
                  <li>
                    it comes from chamber 8C (accident insurance) or 9C (mostly disability
                    insurance), or its legal field is disability insurance;
                  </li>
                  <li>
                    Suva is a party, the legal field is accident insurance, or a UVG/UVV article is
                    cited;
                  </li>
                  <li>
                    it comes from a related chamber (4A, 1C, 2C, 6B) and contains enough
                    insurance-law terms.
                  </li>
                </ul>
                <p>
                  {passReason(t)} The screen is deliberately generous: it was tuned so that every
                  ruling Suva selected in Q4 2025 and Q1 2026 passes. Rulings that fail are not read
                  by Apertus and get at most 20 points.
                </p>
                <p>
                  <b>Not only Suva cases.</b> Rulings involving other accident insurers (AXA,
                  Allianz, Vaudoise …) or IV offices are assessed the same way: the UVG applies to
                  all accident insurers, and IV rulings decide questions that also apply through the
                  ATSG. More than half of the rulings Suva selected in Q4 2025 and Q1 2026 did not
                  involve Suva as a party.
                </p>
              </Explainer>
            </li>
            {stages.map((stage, index) => (
              <li key={stage.key} className={`rel-stage rel-stage-${stage.key}`}>
                <div className="rel-stage-head">
                  <span className="rel-step">{index + 1}</span>
                  <Hint text={HINTS.stage[stage.key]}>
                    <span className="rel-stage-title rel-hint" tabIndex={0}>
                      {stage.title}
                    </span>
                  </Hint>
                  {stage.value !== null && (
                    <Hint text={HINTS.stageMath}>
                      <span className="rel-stage-math rel-hint" tabIndex={0}>
                        {t.prefilter_pass
                          ? `${Math.round(stage.value)}/100 × ${stage.weight} = `
                          : `${Math.round(stage.value)}/100, capped at 20 → `}
                        <b>{stage.points?.toFixed(1)}</b>
                      </span>
                    </Hint>
                  )}
                </div>
                <p className="rel-stage-desc">{stage.description}</p>
                {stage.checks.length > 0 && (
                  <ul className="rel-checks">
                    {stage.checks.map((check) => (
                      <li key={check.key} className={`rel-check rel-check-${check.state}`}>
                        <CheckIcon state={check.state} />
                        <span className="rel-check-body">
                          <span>{check.label}</span>
                          {check.chips && check.chips.length > 0 && (
                            <span className="rel-keywords" lang="de">
                              {check.chips.map((chip) => (
                                <Hint key={chip} text={HINTS.keyword}>
                                  <mark>{chip}</mark>
                                </Hint>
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
                <StageExplanation stage={stage} t={t} ruleSum={ruleSum} />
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
          <Explainer>
            <p>The score is the sum of the points from each step:</p>
            <p className="rel-math">
              {stages
                .map(
                  (s) =>
                    `${n1(s.points)} (${{ rules: "rule checks", model: "Apertus", sim: "similarity" }[s.key]})`,
                )
                .join(" + ")}{" "}
              = <b>{score.toFixed(1)}</b>
            </p>
            <p>
              The tier follows from fixed cutoffs: <b>highly relevant</b> from {th.high},{" "}
              <b>moderately relevant</b> from {th.moderate}, otherwise <b>low relevance</b>. Here{" "}
              {score.toFixed(1)} is {score >= th.high ? "at or above" : "below"} {th.high}
              {score < th.high &&
                (score >= th.moderate ? ` and at or above ${th.moderate}` : ` and ${th.moderate}`)}
              .
            </p>
            <p>
              The weights and the cutoff of {th.high} were chosen on Suva's own 60 labelled rulings
              of Q4 2025 and Q1 2026. They favour not missing a relevant ruling over a shorter list.
              A lawyer can change the tier of any ruling. The change and its reason are logged and
              guide future scoring.
            </p>
          </Explainer>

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
              <Explainer>
                <p>
                  Confidence says how sure the system is about the <b>tier</b>, not about the legal
                  question. It has two equal halves:
                </p>
                <ol>
                  <li>
                    <b>Agreement.</b>{" "}
                    {typeof t.llm_score === "number" ? (
                      <>
                        Apertus gave {n0(t.llm_score)}, the rule checks{" "}
                        {n0(t.features?.feature_score)}. The closer they are, the better:{" "}
                        <span className="rel-math-inline">
                          1 − |{n0(t.llm_score)} − {n0(t.features?.feature_score)}| / 100 ={" "}
                          {Math.round(conf.agreement * 100)} %
                        </span>
                      </>
                    ) : (
                      <>Apertus did not assess this ruling, so agreement is fixed at 40 %.</>
                    )}
                  </li>
                  <li>
                    <b>Safety margin.</b> The score is {conf.margin} points from the nearest cutoff.
                    12 points or more counts as fully safe:{" "}
                    <span className="rel-math-inline">
                      min(1, {conf.margin} / 12) = {Math.round(Math.min(1, conf.margin / 12) * 100)}{" "}
                      %
                    </span>
                  </li>
                </ol>
                <p className="rel-math">
                  ({Math.round(conf.agreement * 100)} % +{" "}
                  {Math.round(Math.min(1, conf.margin / 12) * 100)} %) / 2 = <b>{conf.value}</b>
                </p>
                <p>
                  A ruling is marked as an edge case to double-check if confidence is below 40, the
                  score is within 3 points of a cutoff, Apertus and the rules differ by 50 points or
                  more, Apertus gave no usable answer, or a lawyer changed the tier.
                </p>
              </Explainer>
            </div>
          )}

          <p className="rel-provenance">
            {t.model && t.model !== "rules" ? `Scored by ${t.model}` : "Scored by the rules"}
            {scoredOn && ` on ${scoredOn}`}. Weights, cutoffs and terms can be adjusted in Settings.
          </p>
        </details>
      </section>
    </TooltipProvider>
  );
}
