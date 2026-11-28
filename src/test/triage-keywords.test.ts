import { describe, expect, it } from "vitest";
import { uiMessages } from "@/lib/ui-messages";
import { keywordOptions, matchesKeywords, SIGNAL_LABELS } from "@/lib/triage-keywords";

describe("signal labels", () => {
  it("map every chip key to a translated message", () => {
    expect(Object.keys(SIGNAL_LABELS)).toEqual(["model", "rules", "similarity"]);
    for (const label of Object.values(SIGNAL_LABELS)) {
      expect(uiMessages[label]?.de).toBeTruthy();
      expect(uiMessages[label]?.fr).toBeTruthy();
    }
    expect(uiMessages[SIGNAL_LABELS.rules]).toEqual({ de: "Regeln", fr: "Règles" });
  });
});

describe("keyword filter", () => {
  const rows = [
    { top_keywords: ["unfall", "unfallversicherung", "laa"] },
    { top_keywords: ["uvg", "suva"] },
    { top_keywords: null },
    {},
  ];

  it("offers the sorted, deduped tags shown in the box", () => {
    expect(keywordOptions(rows)).toEqual(["suva", "unfallversicherung", "uvg"]);
  });

  it("matches rows that show a selected tag", () => {
    const selected = new Set(["uvg"]);
    expect(rows.map((row) => matchesKeywords(row, selected))).toEqual([true, true, false, false]);
  });

  it("does not match a removed alias or shorter duplicate", () => {
    expect(matchesKeywords(rows[0], new Set(["unfall"]))).toBe(false);
  });

  it("matches everything when nothing is selected", () => {
    expect(rows.every((row) => matchesKeywords(row, new Set()))).toBe(true);
  });
});
