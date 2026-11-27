# Suva Case Law Notebook

A split workspace where a Suva legal expert reads a Swiss Federal Supreme Court judgment on the left and edits its German and French summaries on the right, with Apertus suggestions. Runs fully offline on demo data.

## Data
- No real exports are available, so the app ships with 6 invented sample cases (plausible BGer-style IDs such as "8C_123/2025", titles on accident insurance topics, German and French reference summaries, paragraph-numbered judgment excerpts).
- Every sample is clearly labelled "Demo data — not real case law"; relevance scores labelled "Demo score". Decision and publication dates are separate fields, shown only when set. One case has text "link only" to show the compact unavailable-text state.
- Swapping in real data later means replacing one data file.

## Layout
```text
[ floating glass toolbar: case switcher (search) | Cases | Add judgment | save status ]
+---------------------------+---------------------------+
| CASE (opaque, scrolls)    | NOTEBOOK (opaque, scrolls)|
| ID, title, dates          | [DE | FR] glass segmented |
| Open original judgment    | status: Apertus draft /   |
| Relevance + explanation   |   Edited by you / Reviewed|
| Judgment text, ¶ anchors  | editable paragraphs       |
|                           | Reference toggle          |
|                           | glass action bar          |
+---------------------------+---------------------------+
```
- Narrow screens: glass "Case / Notebook" segmented control, keeping case, draft and language.
- Cases view: list with sort by relevance, decision date, publication date; click opens workspace.
- Add judgment: URL field, item appears in list as "Awaiting processing".

## Notebook behaviour
- Independent DE and FR drafts per case, starting from the reference summary (labelled "Starting point: Suva reference").
- Select a paragraph → "Suggest revision" with optional instruction → proposal shown directly below, labelled "Demo suggestion", with source references (¶ chips). "Apply suggestion" replaces only that paragraph; "Undo" restores it; "Dismiss" closes. Typing elsewhere is kept while pending.
- Clicking a ¶ reference scrolls and highlights the passage on the left; position kept across DE/FR switches.
- "Mark reviewed" per language; editing after review returns status to "Edited by you".
- Autosave to the browser with a quiet "Saved" indicator; survives reload and case changes.

## Look
Inspired by the reference: warm off-white, charcoal, fine 1px charcoal rules, a tall condensed serif for case titles, system sans for UI, restrained red accent. Glass (blur, fine border, highlight) only on toolbar, switcher, segmented controls, action bar.

## Technical details
- TanStack Start routes: `/` workspace (case id + language in URL search), `/cases`.
- `src/lib/apertus.ts` adapter: if `VITE_APERTUS_URL` is set, calls it for drafts/suggestions; otherwise returns demo suggestions. No backend or Cloud needed.
- `src/data/cases.ts` dummy dataset; drafts/status in localStorage via a small store, client-only to avoid SSR mismatch.
- Unit tests: review status per language, apply/undo replaces only the selected paragraph.
- Verify in browser the 6-step flow from the brief, including a narrow viewport.
