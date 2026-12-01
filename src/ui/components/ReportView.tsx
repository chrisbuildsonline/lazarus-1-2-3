// The Report step (report-tab spec): the provenance report of the file as it stands, the three downloads,
// and the table of every formula. Text comes from the view model, which prints every stored digit. The
// table never wraps a cell and scrolls inside its own region, with the Cell column kept in view.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { COPY } from "../copy.ts";
import type { ReportModel } from "../model/report-view.ts";
import { STATUS_ORDER } from "../model/totals.ts";
import { StatusPill } from "./StatusPill.tsx";
import { STEP_PANEL } from "./StepTabs.tsx";

export type ReportViewProps = {
  file: string;
  status: "loading" | "ready" | "none";
  model: ReportModel | null;
  /** Why there is no report (no fingerprint). */
  reason: string | null;
  /** Ref callback for the h1, which takes focus when the step appears. */
  titleRef?: (el: HTMLHeadingElement | null) => void;
  /** The step tabs, under the title on a phone. */
  steps?: ReactNode;
  /** The three download buttons. */
  actions: ReactNode;
};

const TONE_CLASS = {
  pending: "pill pill--queue-waiting",
  proposed: "pill pill--queue-waiting",
  approved: "pill pill--queue-approved",
  rejected: "pill pill--queue-rejected",
} as const;

/** The scroll surface of the formula table. `data-more` is true while there is more to scroll to the right;
 * the stylesheet draws a right-edge fade only then. Measured in the browser, so it starts false. */
function ScrollTable({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setMore(el.scrollWidth > el.clientWidth && el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(el);
    if (el.firstElementChild) watch?.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", measure);
      watch?.disconnect();
    };
  }, []);
  return (
    <div className="report-table-wrap" data-more={more ? "true" : "false"}>
      <div ref={box} className="report-table" role="region" aria-label={COPY.reportTableLabel} tabIndex={0}>
        {children}
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="surface report__section" aria-labelledby={id}>
      <h2 id={id} className="report__h2">
        {title}
      </h2>
      {children}
    </section>
  );
}

const List = ({ items }: { items: { label: string; detail: string }[] }) =>
  items.length === 0 ? (
    <p className="report__muted">{COPY.reportNone}</p>
  ) : (
    <ul className="report__list">
      {items.map((x, i) => (
        <li key={i} className="report__list-item">
          <code>{x.label}</code> <span>{x.detail}</span>
        </li>
      ))}
    </ul>
  );

function Body({ m }: { m: ReportModel }) {
  const h = m.headline;
  return (
    <>
      <Section id="report-file" title={COPY.reportSections.file}>
        <dl className="report__facts">
          {m.facts.map((f) => (
            <div key={f.label} className={f.mono ? "report__fact report__fact--wide" : "report__fact"}>
              <dt className="report__label">{f.label}</dt>
              <dd className={f.mono ? "report__value mono" : "report__value"}>{f.value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="report-totals" title={COPY.reportSections.totals}>
        <p className="report__big">
          {h.pct === null ? COPY.noFormulas : h.pct}
          {h.pct !== null && <span className="report__word">{COPY.reportVerifiedWord}</span>}
        </p>
        {h.after && <p className="report__after">{h.after}</p>}
        <ul className="report__counts">
          {STATUS_ORDER.map((s) => (
            <li key={s} className="report__count">
              <StatusPill status={s} />
              <span>{h.counts[s]}</span>
            </li>
          ))}
        </ul>
        <p className="report__muted">{h.line}</p>
        <p className="report__kept">{h.kept}</p>
      </Section>

      {m.sheets.length > 0 && (
        <Section id="report-sheets" title={COPY.reportSections.sheets}>
          <ul className="report__list">
            {m.sheets.map((s) => (
              <li key={s.name} className="report__list-item">
                <span>{s.line}</span>
                {s.wording && <p className="report__muted">{s.wording}</p>}
                {s.fields && <p className="report__muted">{s.fields}</p>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {m.repairs && (
        <Section id="report-repairs" title={COPY.reportSections.repairs}>
          <p className="report__kept">{m.repairs.notice}</p>
          <p className="report__muted">{m.repairs.caveat}</p>
          {m.repairs.items.map((x) => (
            <div key={x.title} className="report__item">
              <div className="report__item-head">
                <code>{x.title}</code>
                <span className={TONE_CLASS[x.tone]}>{x.state}</span>
                {x.when && <span className="report__muted">{x.when}</span>}
              </div>
              <p>
                {x.restore}. {x.detail}
              </p>
              {x.neighbours && <p className="report__muted">{x.neighbours}</p>}
            </div>
          ))}
          <p>{m.repairs.afterLine}</p>
          <h3 className="report__label">{COPY.reportAuditLog}</h3>
          <ul className="report__log">
            {m.repairs.log.map((e, i) => (
              <li key={i}>
                <code>{e.at}</code> <span>{e.text}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {m.macros && (
        <Section id="report-macros" title={COPY.reportSections.macros}>
          <p className="report__kept">{m.macrosNotice}</p>
          {m.macros.map((x, i) => (
            <div key={i} className="report__item">
              <div className="report__item-head">
                <span className="report__label">{x.kind}</span>
                <code>{x.title}</code>
                <span className={TONE_CLASS[x.state]}>{x.decision}</span>
                {x.when && <span className="report__muted">{x.when}</span>}
              </div>
              <p className="report__muted">{x.cells}</p>
              {x.steps.length > 0 && (
                <ul className="report__log">
                  {x.steps.map((s, j) => (
                    <li key={j}>
                      <code>{s.raw}</code> <span>{s.label}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="report__label">
                {COPY.explanationLabel}
                {x.model && <span className="report__muted"> {x.model}</span>}
              </p>
              <p className={x.explanation === null ? "report__muted" : "report__explain"}>{x.explanation ?? COPY.reportNoExplanation}</p>
            </div>
          ))}
        </Section>
      )}

      {m.hardTotals && (
        <Section id="report-hard-totals" title={m.hardTotals.title}>
          <p className="report__kept">{m.hardTotals.notice}</p>
          <p className="report__muted">{m.hardTotals.limits}</p>
          {m.hardTotals.items.map((x) => (
            <div key={x.title} className="report__item">
              <div className="report__item-head">
                <span className="report__label">{COPY.hardTotalsKind}</span>
                <code>{x.title}</code>
                <span className={TONE_CLASS.pending}>{x.state}</span>
              </div>
              <p>{x.message}</p>
              <p className="report__muted">{x.stands}</p>
            </div>
          ))}
        </Section>
      )}

      <section className="surface report__cols" aria-label={`${COPY.reportSections.features}, ${COPY.reportSections.opcodes}`}>
        <div className="report__section">
          <h2 className="report__h2">{COPY.reportSections.features}</h2>
          <List items={m.features} />
        </div>
        <div className="report__section">
          <h2 className="report__h2">{COPY.reportSections.opcodes}</h2>
          <List items={m.opcodes} />
        </div>
      </section>

      <Section id="report-formulas" title={COPY.reportSections.formulas}>
        {m.rows.length === 0 ? (
          <p className="report__muted">{COPY.reportNoRows}</p>
        ) : (
          <ScrollTable>
            <table>
              <thead>
                <tr>
                  {COPY.reportColumns.map((c) => (
                    <th key={c} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.rows.map((r) => (
                  <tr key={r.address} className={r.repaired ? "report-row report-row--repaired" : "report-row"}>
                    <td className="report-cell report-cell--addr">{r.address}</td>
                    <td className="report-cell report-cell--mono">{r.lotus}</td>
                    <td className="report-cell report-cell--mono">{r.excel}</td>
                    <td className="report-cell report-cell--mono">{r.stored}</td>
                    <td className="report-cell report-cell--mono">{r.recalculated}</td>
                    <td className="report-cell">
                      <span className="report-status">
                        <StatusPill status={r.status} />
                        {r.repaired && (
                          <span className="pill pill--repaired">
                            <span className="pill__glyph glyph--check" aria-hidden="true" />
                            {COPY.reportRepairedBy}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="report-cell report-cell--reason">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollTable>
        )}
      </Section>
    </>
  );
}

export function ReportView(p: ReportViewProps) {
  return (
    <main id={STEP_PANEL} className="report">
      <div className="report__head">
        <h1 ref={p.titleRef} className="title" tabIndex={-1}>
          {COPY.reportViewTitle}
        </h1>
        {p.steps}
        <p className="report__lede">{COPY.reportLede(p.file)}</p>
        <div className="report__actions" role="group" aria-label={COPY.reportDownloads}>
          {p.actions}
        </div>
      </div>
      {p.status === "loading" && (
        <p role="status" className="report__status">
          {COPY.reportBuilding}
        </p>
      )}
      {p.status === "none" && (
        <section className="surface report__section">
          <p className="report__reason">{p.reason}</p>
        </section>
      )}
      {p.status === "ready" && p.model && <Body m={p.model} />}
    </main>
  );
}
