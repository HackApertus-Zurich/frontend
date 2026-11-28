/**
 * Turns the signals the Urteilsradar backend stores for each scored ruling into plain-language checks.
 *
 * The point values mirror the backend so the page shows how the score really comes about:
 *   - rule points:   backend/src/urteilsradar/prefilter.py `feature_score` (and explain.py `rule_items`)
 *   - final score:   backend/src/urteilsradar/triage.py `combine` (weights and cutoffs come from /api/explain)
 *   - confidence:    backend/src/urteilsradar/explain.py `confidence`
 * Keep them in sync when the backend formula changes.
 */

export type Features = {
  chamber?: string | null;
  suva_party?: boolean | null;
  uvg_articles?: number | null;
  field_hit?: boolean | null;
  iv_field?: boolean | null;
  procedural?: boolean | null;
  keyword_score?: number | null;
  negative_score?: number | null;
  top_keywords?: string[] | null;
  feature_score?: number | null;
  sim_score?: number | null;
  similarity?: number | null;
  topic_fit?: number | null;
  guidance?: number | null;
  llm_overall?: number | null;
  reason_fr?: string | null;
};

export type TriageRow = {
  score?: number | null;
  tier?: string | null;
  override_tier?: string | null;
  override_note?: string | null;
  reason?: string | null;
  topics?: string[] | null;
  quotes?: { passage: string; consideration?: string | null }[] | null;
  features?: Features | null;
  llm_score?: number | null;
  prefilter_pass?: number | boolean | null;
  model?: string | null;
  updated_at?: string | null;
};

export type Confidence = {
  value: number;
  label: string;
  agreement: number;
  margin: number;
  flags: string[];
  edge: boolean;
};

export type Review = {
  approved_by?: string[];
  agree?: string[];
  disagree?: string[];
  verified?: boolean;
  double_checked?: boolean;
  disputed?: boolean;
};

export type Explain = {
  weights?: { llm: number; features: number; similarity: number };
  thresholds?: { high: number; moderate: number };
  confidence?: Confidence | null;
  review?: Review | null;
};

export type Check = {
  key: string;
  state: "yes" | "no" | "partial" | "against";
  label: string;
  detail?: string | undefined;
  hint?: string | undefined;
  points?: number;
  chips?: string[];
};

export type Stage = {
  key: "rules" | "model" | "sim";
  title: string;
  description: string;
  value: number | null;
  weight: number;
  points: number | null;
  checks: Check[];
};

export type Tier = "high" | "moderate" | "low";

export const DEFAULT_WEIGHTS = { llm: 0.65, features: 0.25, similarity: 0.1 };
export const DEFAULT_THRESHOLDS = { high: 64, moderate: 45 };
export const TIER_LABEL: Record<Tier, string> = {
  high: "Highly relevant",
  moderate: "Moderately relevant",
  low: "Low relevance",
};

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const round1 = (value: number) => Math.round(value * 10) / 10;

// The keyword list has several spellings of the same signal; show each idea once.
const KEYWORD_ALIASES: Record<string, string> = {
  "schweizerische unfallversicherungsanstalt": "suva",
  "caisse nationale suisse": "suva",
  laa: "uvg",
  lainf: "uvg",
  lpga: "atsg",
};

/** Keywords the rule stage found, most important first, without aliases or shorter duplicates. */
export function foundKeywords(keywords: string[] | null | undefined, limit = 8): string[] {
  const unique = [...new Set((keywords ?? []).map((k) => KEYWORD_ALIASES[k] ?? k))];
  // "unfall" adds nothing next to "unfallversicherung" or "unfallkausal"
  return unique
    .filter((k) => !unique.some((other) => other !== k && other.startsWith(k)))
    .slice(0, limit);
}

// Topics that only restate a key fact (party status, the bare legal field) are not legal issues.
const PARTY_TOPIC =
  /^(?:die\s+)?suva\s+(?:als|ist)\s+(?:verfahrens)?partei\b|^partei(?:stellung)?\s+(?:der\s+)?suva\b|^(?:la\s+)?suva\s+(?:comme|en tant que)\s+partie\b|^suva\s+as\s+(?:a\s+)?party\b/i;
const FIELD_TOPIC = /^(?:unfallversicherung|uvg|assurance-accidents|laa)$/i;

/** Apertus topics without the ones the key facts already show. */
export function legalIssues(topics: string[] | null | undefined, f: Features = {}): string[] {
  return (topics ?? []).filter((topic) => {
    const tt = topic.trim();
    if (f.suva_party && PARTY_TOPIC.test(tt)) return false;
    if (f.field_hit && FIELD_TOPIC.test(tt)) return false;
    return true;
  });
}

/** Hover hints that teach what each part of the relevance panel means. */
export const HINTS = {
  score:
    "Relevance score from 0 to 100. It combines Apertus' assessment, fixed rule checks and similarity to rulings Suva selected before.",
  override: "A lawyer changed the tier. Their reason is shown below and guides future scoring.",
  confidence:
    "How sure the system is about the tier (0–100): high when Apertus and the rule checks agree and the score is far from a cutoff. With low confidence, read the ruling yourself.",
  edge: "Something makes the tier uncertain, e.g. the score is close to a cutoff or Apertus and the rules disagree. Please double-check.",
  verified: "A lawyer approved the summary or agreed with this assessment.",
  doubleChecked: "Two different lawyers agreed with this assessment (four-eyes principle).",
  disputed: "A reviewer disagreed with this assessment. See the review details.",
  issues: "The legal questions the ruling decides, as identified by Apertus from the ruling text.",
  issue: "Legal question identified by Apertus in this ruling.",
  why: "Apertus' explanation in two sentences, in German and French.",
  passages:
    "Verbatim quotes Apertus based its assessment on. Each quote is checked against the ruling text; quotes that cannot be found are discarded.",
  keyword:
    "Term from the insurance-law keyword list found in the ruling text. Lawyers can edit the list in Settings.",
  points: "Points this check adds to the rule score (0–100).",
  stageMath: "The step's value (0–100) × its weight = the points it adds to the score.",
  stage: {
    gate: "A fast screen before any AI is used. Rulings without a link to accident or disability insurance are not sent to Apertus.",
    rules: "Fixed checks on the text: same input, same result.",
    model:
      "Apertus, the Swiss open language model, reads the ruling with Suva's selection criteria.",
    sim: "Text comparison with the rulings Suva selected and summarised in the past.",
  },
};

export function guidanceText(v: number): string {
  return v >= 80
    ? "Clarifies or refines a legal question"
    : v >= 40
      ? "Applies settled principles to a typical case"
      : "Routine application of settled practice";
}

export function ruleChecks(f: Features): Check[] {
  const checks: Check[] = [
    {
      key: "party",
      state: f.suva_party ? "yes" : "no",
      label: f.suva_party ? "Suva is a party to the case" : "Suva is not a party",
      points: f.suva_party ? 30 : 0,
    },
    f.iv_field && !f.field_hit
      ? {
          key: "field",
          state: "yes",
          label: "Legal field: disability insurance (IV)",
          detail: "IV principles also apply in accident insurance (ATSG)",
          points: 10,
        }
      : {
          key: "field",
          state: f.field_hit ? "yes" : "no",
          label: f.field_hit
            ? "Legal field: accident insurance"
            : "Legal field is not accident insurance",
          points: f.field_hit ? 20 : 0,
        },
  ];
  if (f.field_hit && f.iv_field) {
    checks.push({
      key: "iv",
      state: "yes",
      label: "Also concerns disability insurance (IV)",
      points: 10,
    });
  }
  checks.push({
    key: "chamber",
    state: f.chamber === "8C" ? "yes" : "no",
    label:
      f.chamber === "8C"
        ? "Decided by the social-insurance chamber 8C"
        : `Chamber ${f.chamber || "unknown"}, not the accident-insurance chamber 8C`,
    points: f.chamber === "8C" ? 10 : 0,
  });
  const articles = f.uvg_articles ?? 0;
  checks.push({
    key: "articles",
    state: articles > 0 ? "yes" : "no",
    label:
      articles > 0
        ? `Cites UVG/UVV articles ${articles === 1 ? "once" : `${articles} times`}`
        : "No UVG/UVV article cited",
    detail: articles > 0 ? "4 points per citation, at most 25" : undefined,
    points: Math.min(25, articles * 4),
  });
  const keywords = foundKeywords(f.top_keywords);
  checks.push({
    key: "keywords",
    state: keywords.length ? "yes" : "no",
    label: keywords.length
      ? "Insurance-law terms found in the text"
      : "No insurance-law terms found",
    detail: keywords.length
      ? `Term weight ${f.keyword_score ?? 0} × 0.6, at most 25 · terms editable in Settings`
      : undefined,
    points: round1(Math.min(25, (f.keyword_score ?? 0) * 0.6)),
    chips: keywords,
  });
  if (f.procedural) {
    checks.push({
      key: "procedural",
      state: "against",
      label: "Procedural decision only (e.g. not entered into)",
      points: -25,
    });
  }
  if ((f.negative_score ?? 0) > 0) {
    checks.push({
      key: "negative",
      state: "against",
      label: "Off-topic terms (criminal, tax, construction or immigration law)",
      points: -round1(Math.min(20, (f.negative_score ?? 0) * 2)),
    });
  }
  return checks;
}

export function modelChecks(f: Features): Check[] {
  const checks: Check[] = [];
  if (finite(f.topic_fit)) {
    const v = f.topic_fit;
    checks.push({
      key: "fit",
      state: v >= 80 ? "yes" : v >= 50 ? "partial" : "no",
      label:
        v >= 80
          ? "Core Suva subject matter"
          : v >= 50
            ? "Related to Suva's work"
            : "Peripheral to Suva's work",
      detail: `Fit with Suva practice ${Math.round(v)}/100`,
    });
  }
  if (finite(f.guidance)) {
    const v = f.guidance;
    checks.push({
      key: "guidance",
      state: v >= 80 ? "yes" : v >= 40 ? "partial" : "no",
      label: guidanceText(v),
      detail: `Guidance value for future cases ${Math.round(v)}/100`,
    });
  }
  if (finite(f.llm_overall)) {
    checks.push({
      key: "overall",
      state: f.llm_overall >= 70 ? "yes" : f.llm_overall >= 40 ? "partial" : "no",
      label: "Overall relevance for Suva",
      detail: `${Math.round(f.llm_overall)}/100`,
    });
  }
  return checks;
}

export function similarityCheck(sim: number | null | undefined): Check[] {
  if (!finite(sim)) return [];
  return [
    {
      key: "similar",
      state: sim >= 70 ? "yes" : sim >= 35 ? "partial" : "no",
      label:
        sim >= 70
          ? "Very close to rulings Suva has summarised before"
          : sim >= 35
            ? "Resembles rulings Suva has summarised before"
            : "Little resemblance to earlier Suva selections",
      detail: "Text match (BM25) against Suva's past selections",
    },
  ];
}

/** Rounds parts to one decimal so that the shown parts add up exactly to the shown total. */
export function roundParts(values: number[], total: number): number[] {
  const target = Math.round(total * 10);
  const tenths = values.map((v) => v * 10);
  const floors = tenths.map(Math.floor);
  let missing = target - floors.reduce((a, b) => a + b, 0);
  const order = tenths
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest);
  const out = [...floors];
  for (const { i } of order) {
    if (missing <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    missing--;
  }
  return out.map((v) => v / 10);
}

/** The scoring stages with their value, weight and points, as triage.combine computes them. */
export function scoringStages(t: TriageRow, x?: Explain | null): Stage[] {
  const f = t.features ?? {};
  const w = x?.weights ?? DEFAULT_WEIGHTS;
  const rules = finite(f.feature_score) ? f.feature_score : null;
  const sim = finite(f.sim_score) ? f.sim_score : null;
  const model = finite(t.llm_score) ? t.llm_score : null;
  const pts = (value: number | null, weight: number) => (value === null ? null : value * weight);

  if (!t.prefilter_pass) {
    return [
      {
        key: "rules",
        title: "Rule checks",
        description: "The rules alone decide, capped at 20 points.",
        value: rules,
        weight: 1,
        points: rules === null ? null : Math.min(rules, 20),
        checks: ruleChecks(f),
      },
    ];
  }
  const noModel = model === null;
  const stages: Stage[] = [
    {
      key: "rules",
      title: "Rule checks",
      description: "Fixed, transparent checks on the text. Same input, same result.",
      value: rules,
      weight: noModel ? 0.85 : w.features,
      points: pts(rules, noModel ? 0.85 : w.features),
      checks: ruleChecks(f),
    },
  ];
  if (!noModel) {
    stages.push({
      key: "model",
      title: "Apertus assessment",
      description:
        "Apertus reads the ruling with Suva's selection criteria; its score is the mean of these three ratings.",
      value: model,
      weight: w.llm,
      points: pts(model, w.llm),
      checks: modelChecks(f),
    });
  }
  stages.push({
    key: "sim",
    title: "Similarity to Suva's past selections",
    description: "How closely the text matches rulings Suva chose and summarised before.",
    value: sim,
    weight: noModel ? 0.15 : w.similarity,
    points: pts(sim, noModel ? 0.15 : w.similarity),
    checks: similarityCheck(sim),
  });
  // show points that add up to the stored score (unless the weights changed since scoring)
  const raw = stages.map((s) => s.points ?? 0);
  const sum = raw.reduce((a, b) => a + b, 0);
  const shown = roundParts(raw, finite(t.score) && Math.abs(sum - t.score) <= 0.2 ? t.score : sum);
  return stages.map((s, i) => ({ ...s, points: s.points === null ? null : (shown[i] ?? null) }));
}

/** Short "at a glance" facts for the top of the panel: the strongest signals, positive and negative. */
export function keyFacts(t: TriageRow): Check[] {
  const f = t.features ?? {};
  const facts: Check[] = [];
  const add = (key: string, state: Check["state"], label: string, hint: string) =>
    facts.push({ key, state, label, hint });
  if (f.suva_party)
    add(
      "party",
      "yes",
      "Suva is a party",
      "Suva is named as a party in the ruling. This adds points but is not required: more than half of the rulings Suva selected involved other insurers or IV offices.",
    );
  if (f.field_hit)
    add(
      "field",
      "yes",
      "Accident insurance",
      "The court filed the ruling under accident insurance (UVG).",
    );
  else if (f.iv_field)
    add(
      "field",
      "yes",
      "Disability insurance",
      "The court filed the ruling under disability insurance (IV). IV rulings often decide questions that also apply to accident insurance through the ATSG.",
    );
  if (f.chamber === "8C")
    add(
      "chamber",
      "yes",
      "Chamber 8C",
      "The Federal Supreme Court's fourth public-law division (8C) decides accident and disability insurance appeals.",
    );
  if ((f.uvg_articles ?? 0) > 0)
    add(
      "articles",
      "yes",
      `${f.uvg_articles} UVG/UVV citation${f.uvg_articles === 1 ? "" : "s"}`,
      "How often the ruling cites articles of the UVG or UVV (Federal Act and Ordinance on Accident Insurance).",
    );
  if (finite(f.guidance))
    add(
      "guidance",
      f.guidance >= 80 ? "yes" : f.guidance >= 40 ? "partial" : "no",
      f.guidance >= 80
        ? "Clarifies the law"
        : f.guidance >= 40
          ? "Settled practice applied"
          : "Routine",
      `Apertus rates the guidance value for future cases at ${Math.round(f.guidance)}/100. 80 or more: the ruling clarifies or refines a legal question. 40–79: known principles applied to a typical case, useful as an example. Below 40: routine.`,
    );
  // similarity only counts once the pre-filter has passed
  if (t.prefilter_pass && finite(f.sim_score) && f.sim_score >= 70)
    add(
      "similar",
      "yes",
      "Like past Suva selections",
      "The text closely matches rulings Suva selected and summarised before.",
    );
  if (f.procedural)
    add(
      "procedural",
      "against",
      "Procedural only",
      "The court did not decide on the merits (e.g. the appeal was not entered into). Usually not relevant unless it settles a general procedural question.",
    );
  if ((f.negative_score ?? 0) > 0)
    add(
      "negative",
      "against",
      "Off-topic terms",
      "The text contains terms from unrelated fields (criminal, tax, construction or immigration law).",
    );
  if (!t.prefilter_pass)
    add(
      "gate",
      "against",
      "Pre-filter not passed",
      "No link to accident or disability insurance was found, so Apertus did not read the ruling.",
    );
  return facts;
}

export function tierFor(score: number, th = DEFAULT_THRESHOLDS): Tier {
  return score >= th.high ? "high" : score >= th.moderate ? "moderate" : "low";
}

/** Whitespace-insensitive search for a passage in the rendered text; scrolls to it and flashes it. */
export function scrollToPassage(root: HTMLElement | null, passage: string): boolean {
  if (!root || !passage) return false;
  const needle = passage.replace(/\s+/g, " ").trim().slice(0, 60);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let text = "";
  const starts: { node: Text; at: number }[] = [];
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    starts.push({ node, at: text.length });
    text += node.data;
  }
  const flat = text.replace(/\s/g, " ");
  // collapse runs of spaces while keeping a map back to raw offsets
  let collapsed = "";
  const map: number[] = [];
  for (let i = 0; i < flat.length; i++) {
    if (flat[i] === " " && collapsed.endsWith(" ")) continue;
    collapsed += flat[i];
    map.push(i);
  }
  const hit = collapsed.indexOf(needle);
  if (hit < 0) return false;
  const raw = map[hit] ?? 0;
  const owner = [...starts].reverse().find((s) => s.at <= raw)?.node.parentElement;
  // the quote's own <mark> if the text marks it, else its paragraph
  const block = owner?.closest("mark, [data-study-source], [data-passage]") ?? owner;
  if (!block) return false;
  block.scrollIntoView({ block: "center", behavior: "smooth" });
  block.classList.remove("flash");
  void (block as HTMLElement).offsetWidth; // restart the animation
  block.classList.add("flash");
  return true;
}
