# Requirements: What-if for typed totals

A typed total (hard-typed-totals spec) is a number typed where an @SUM belongs. The What-if lets a person see
the risk for themselves: change one figure the typed total stands in for, and watch the sum that would follow
move while the typed number stays put. It is a simulation in the browser. It is not a repair and not an edit.

1. **Scope.** The What-if appears in the Sheet view under the Typed totals note, only when the shown sheet has
   at least one typed-total finding. A sheet without findings shows nothing new.
2. **Pick.** The person picks a finding (a select, only when there is more than one) and one figure from the
   cells that finding's range covers (a select, one option per numeric cell, named by its address, the first
   label on its row or column when there is one, and its stored value, for example "C58 Vermont, 4,201,000").
3. **Change.** The person types a new number for that figure. Only a finite number counts. Empty or invalid
   input means no change.
4. **Follows, does not follow.** With a change, the line "SUM(range) would give N" uses the changed figure and
   the other stored figures, added by the engine in the range's order. The typed total keeps its stored value.
   The difference is typed minus sum.
5. **Live red.** While the typed total and the would-be sum differ beyond the one tolerance
   (`withinTolerance`), the result shows in the "differs" tone with the words "Differs from the sum". Otherwise
   it shows "Agrees today". Both update on every keystroke, with no button to press.
6. **Plain label.** A visible line says: "Simulation only. It never touches the file, the stored values, the
   counts, the downloads or the report."
7. **Reset.** A "Reset" button clears the typed text and the picked figure and shows the as-found state again. It
   is disabled while no text is typed. Changing sheet or file also starts clean.
8. **Nothing leaves.** The simulation holds its state in the component only. It does not write to the sheet,
   the verification, the repair log, the report, the XLSX, `localStorage` or the network. Counts, proof bar,
   filters and downloads are identical with and without a change typed (tested at the model level: the sheet
   and the finding are not mutated).
9. **Unchanged is honest.** With no change, the would-be sum equals the finding's own `sum` digit for digit.
10. **No model.** All numbers come from the stored cells and plain addition. No model is involved.
11. **Words.** All strings are in `copy.ts`. No "correct", no exclamation mark.
12. **Limits.** Only the single sheet shown is simulated. Only the finding's own range is used; a figure
    outside it has no effect. The simulation never says the typed number is wrong, only that it would not follow.
