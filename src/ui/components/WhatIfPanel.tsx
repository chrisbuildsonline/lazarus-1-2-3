// The What-if panel (what-if-typed-totals spec): change one figure a typed total stands in for and watch the sum that
// would follow, in this page only. Its state lives here and nowhere else: no sheet, report, download or storage.
import { useId, useMemo, useState } from "react";
import type { Sheet } from "../../parser/index.ts";
import { whatIfFigures, type HardTotalFinding } from "../../verify/index.ts";
import { COPY } from "../copy.ts";
import { figureOption, parseEdit, whatIfView } from "../model/what-if-view.ts";

export type WhatIfPanelProps = {
  sheet: Sheet;
  findings: readonly HardTotalFinding[];
  /** For markup tests: the figure and text the panel starts with. */
  startFigure?: string;
  startText?: string;
};

export function WhatIfPanel({ sheet, findings, startFigure, startText }: WhatIfPanelProps) {
  const id = useId();
  const [which, setWhich] = useState(0);
  const finding = findings[Math.min(which, findings.length - 1)];
  const figures = useMemo(() => (finding ? whatIfFigures(sheet, finding) : []), [sheet, finding]);
  const [figure, setFigure] = useState<string | null>(startFigure ?? null);
  const [text, setText] = useState(startText ?? "");
  if (!finding) return null;
  const picked = figures.find((f) => f.address === figure)?.address ?? figures[0]?.address ?? null;
  const view = whatIfView(finding, figures, picked, text);
  const reset = () => {
    setText("");
    setFigure(null);
  };
  return (
    <section className="typed-totals what-if" aria-label={COPY.whatIfTitle}>
      <h2 className="typed-totals__title">{COPY.whatIfTitle}</h2>
      <p className="typed-totals__intro">{COPY.whatIfSimulation}</p>
      {findings.length > 1 && (
        <p>
          <label htmlFor={`${id}-total`}>{COPY.whatIfTotalLabel} </label>
          <select
            id={`${id}-total`}
            value={which}
            onChange={(e) => {
              setWhich(Number(e.target.value));
              reset();
            }}
          >
            {findings.map((f, i) => (
              <option key={f.address} value={i}>
                {f.address}
              </option>
            ))}
          </select>
        </p>
      )}
      <p className="what-if__controls">
        <label htmlFor={`${id}-figure`}>{COPY.whatIfFigureLabel} </label>
        <select id={`${id}-figure`} value={picked ?? ""} onChange={(e) => setFigure(e.target.value)}>
          {figures.map((f) => (
            <option key={f.address} value={f.address}>
              {figureOption(f)}
            </option>
          ))}
        </select>{" "}
        <label htmlFor={`${id}-value`}>{COPY.whatIfValueLabel} </label>
        <input id={`${id}-value`} type="text" inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />{" "}
        <button type="button" className="btn-ghost" onClick={reset} disabled={text === ""}>
          {COPY.whatIfReset}
        </button>
      </p>
      {text.trim() !== "" && parseEdit(text) === null && (
        <p className="what-if__error" role="alert">
          {COPY.whatIfNotNumber}
        </p>
      )}
      <div aria-live="polite">
        <ul className="typed-totals__list">
          <li className="typed-totals__item" data-tone={view.tone}>
            <span className="typed-totals__text">{[view.typed, view.would, view.difference].filter(Boolean).join(" ")}</span>
            <span className="pill pill--queue-waiting">{view.state}</span>
          </li>
        </ul>
      </div>
      {!view.changed && <p className="typed-totals__limits">{COPY.whatIfHint}</p>}
    </section>
  );
}
