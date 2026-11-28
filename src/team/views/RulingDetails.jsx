import React from "react";
import { Ui, useUiLanguage } from "@/lib/ui-language";
import { SIGNAL_LABELS } from "@/lib/triage-keywords";
import { foundKeywords } from "@/lib/relevance-explain";

const isFinite_ = (value) => typeof value === "number" && Number.isFinite(value);
const RULES_ONLY_REASON = /^(Merkmale:|Vorfilter:|Offline-Schätzung)/;

export function RulingDetails({ r }) {
  const { t } = useUiLanguage();
  const title = (text, signal) => `${t(text)} (${t(SIGNAL_LABELS[signal])})`;
  const signals = r.scoring_signals;
  const reason = r.reason?.trim();
  const hasAiReason =
    isFinite_(signals?.model) && Boolean(reason) && !RULES_ONLY_REASON.test(reason);
  const keywords = foundKeywords(r.top_keywords);
  const similarity = signals?.similarity;

  return (
    <div className="ruling-detail-layout">
      <div className="ruling-detail-section">
        <h4>{title("Why the AI thinks it's relevant?", "model")}</h4>
        <p className="reason">
          {hasAiReason ? r.reason : <Ui>{"No AI assessment for this ruling."}</Ui>}
        </p>
      </div>
      <div className="ruling-detail-section">
        <h4>{title("Keywords found", "rules")}</h4>
        {keywords.length > 0 ? (
          <ul className="row ruling-detail-keywords">
            {keywords.map((keyword) => (
              <li key={keyword} className="tag">
                {keyword}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            <Ui>{"No keywords found."}</Ui>
          </p>
        )}
      </div>
      <div className="ruling-detail-section">
        <h4>{title("Similarity check", "similarity")}</h4>
        <p className="ruling-score">
          {isFinite_(similarity) ? (
            `${Math.round(similarity)} / 100`
          ) : (
            <Ui>{"No similarity score."}</Ui>
          )}
        </p>
      </div>
    </div>
  );
}
