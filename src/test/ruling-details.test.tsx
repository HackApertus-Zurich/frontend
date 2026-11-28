import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RulingDetails } from "@/team/views/RulingDetails";

// Tests render in the default UI language (German).
const render = (r: object) => renderToStaticMarkup(<RulingDetails r={r} />);

const aiRow = {
  reason: "Unfallkausalität bei erneutem Unfall.",
  scoring_signals: { model: 85, rules: 40, similarity: 41.6 },
  top_keywords: ["unfall", "unfallversicherung", "laa", "uvg", "uvg"],
};

describe("RulingDetails", () => {
  it("shows the three sections in order", () => {
    const html = render(aiRow);
    const order = ["Warum hält die KI", "Gefundene Schlüsselwörter", "Ähnlichkeitsprüfung"].map(
      (label) => html.indexOf(label),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("appends the chip label to each section title", () => {
    const html = render(aiRow);
    expect(html).toContain("Warum hält die KI das Urteil für relevant? (Modell)");
    expect(html).toContain("Gefundene Schlüsselwörter (Regeln)");
    expect(html).toContain("Ähnlichkeitsprüfung (Ähnlichkeit)");
  });

  it("shows the AI reason when the model score is finite", () => {
    const html = render(aiRow);
    expect(html).toContain("Unfallkausalität bei erneutem Unfall.");
    expect(html).not.toContain("keine KI-Beurteilung");
  });

  it("shows a model score of zero as an AI reason", () => {
    const html = render({ ...aiRow, scoring_signals: { model: 0, similarity: 1 } });
    expect(html).toContain("Unfallkausalität bei erneutem Unfall.");
  });

  it("hides rules-only fallback reasons", () => {
    const html = render({
      reason: "Merkmale: Suva-Partei",
      scoring_signals: { model: null, rules: 40, similarity: 10 },
    });
    expect(html).not.toContain("Merkmale");
    expect(html).toContain("Für dieses Urteil liegt keine KI-Beurteilung vor.");
  });

  it.each([
    "Merkmale: Suva-Partei",
    "  Vorfilter: kein Treffer",
    "Offline-Schätzung (kein Modell)",
  ])("hides the rules-only reason %j even when the model score is finite", (reason) => {
    const html = render({ ...aiRow, reason });
    expect(html).not.toContain("Suva-Partei");
    expect(html).not.toContain("kein Treffer");
    expect(html).toContain("Für dieses Urteil liegt keine KI-Beurteilung vor.");
  });

  it("handles offline rows with nulled signals", () => {
    const html = render({ reason: null, scoring_signals: null, top_keywords: [] });
    expect(html).toContain("keine KI-Beurteilung");
    expect(html).toContain("Keine Schlüsselwörter gefunden.");
    expect(html).toContain("Kein Ähnlichkeitswert vorhanden.");
  });

  it("dedupes keywords through foundKeywords", () => {
    const html = render(aiRow);
    const tags = [...html.matchAll(/<li class="tag">([^<]*)<\/li>/g)].map((m) => m[1]);
    expect(tags).toEqual(["unfallversicherung", "uvg"]);
  });

  it("rounds the similarity score", () => {
    expect(render(aiRow)).toContain("42 / 100");
    expect(render({ scoring_signals: { similarity: 0 } })).toContain("0 / 100");
  });
});
