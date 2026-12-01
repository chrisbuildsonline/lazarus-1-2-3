// The Typed totals note of the Sheet view (hard-typed-totals spec): typed numbers where the cells beside them are
// @SUM totals, as a finding to look at. It is a plain list, so it reads the same on a phone, and it changes nothing:
// no counts, no filters, no cell. Text comes from the view model, which prints every stored digit.
import type { TypedTotalsView } from "../model/hard-totals-view.ts";

export type HardTotalsNoteProps = { view: TypedTotalsView };

export function HardTotalsNote({ view }: HardTotalsNoteProps) {
  return (
    <aside className="typed-totals" role="note" aria-label={view.title}>
      <h2 className="typed-totals__title">{view.title}</h2>
      <p className="typed-totals__intro">{view.intro}</p>
      <ul className="typed-totals__list">
        {view.items.map((x) => (
          <li key={x.key} className="typed-totals__item" data-tone={x.tone}>
            <span className="typed-totals__text">{x.text}</span>
            <span className="pill pill--queue-waiting">{x.state}</span>
            <span className="typed-totals__stands">{x.stands}</span>
          </li>
        ))}
      </ul>
      {view.more && <p className="typed-totals__more">{view.more}</p>}
      <p className="typed-totals__kept">{view.unchanged}</p>
      <p className="typed-totals__limits">{view.limits}</p>
    </aside>
  );
}
