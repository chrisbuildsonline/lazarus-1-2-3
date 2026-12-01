// The text screen of the floppy boot with the dead cell (dead-cell spec): the gap marker, the ghost,
// the cell text in its own span, and the status line in rise order. Markup only; the animation and the
// look are in dead-cell-css.test.ts and the e2e spec.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { BootOverlay } from "../../../../src/ui/components/BootOverlay.tsx";
import type { RaisedFile } from "../../../../src/workers/verify-protocol.ts";
import { raiseFixture } from "../../helpers/raised.ts";

let m21: RaisedFile;
let ksbase: RaisedFile;
beforeAll(async () => {
  [m21, ksbase] = await Promise.all([raiseFixture("fixtures/noaa-ala-wai-m21/m21tab.wk3"), raiseFixture("fixtures/ksbase/KSBASE.WK1")]);
});

const render = (file: RaisedFile, phone = false) => renderToStaticMarkup(<BootOverlay file={file} phone={phone} reduced onEnd={() => {}} />);
const count = (html: string, re: RegExp) => [...html.matchAll(re)].length;

describe("BootOverlay with the dead cell", () => {
  it("m21tab: one gap marker, one ghost that says it is gone, and the gap has no column letter", () => {
    const html = render(m21);
    expect(count(html, /class="boot__gap"/g)).toBe(1);
    expect(html).toMatch(/<span class="boot__gap"[^>]*aria-hidden="true"/);
    expect(count(html, /boot__ghost/g)).toBe(1);
    expect(html).toMatch(/class="boot__cell boot__ghost[^"]*"[^>]*><span class="boot__text">gone<\/span>/);
    // Column letters: C, then P to V. No letter for the gap.
    const heads = [...html.matchAll(/<span class="boot__head"[^>]*>([A-Z]+)<\/span>/g)].map((m) => m[1]);
    expect(heads).toEqual(["C", "P", "Q", "R", "S", "T", "U", "V"]);
  });

  it("m21tab: five rows, 44 to 48", () => {
    const rows = [...render(m21).matchAll(/<span class="boot__head boot__head--row"[^>]*>(\d+)<\/span>/g)].map((m) => m[1]);
    expect(rows).toEqual(["44", "45", "46", "47", "48"]);
  });

  it("the cells' text sits in its own span, so the rise moves the text and not the cell", () => {
    const html = render(m21);
    expect(html).toContain('<span class="boot__text">0.01228</span>');
    expect(html).not.toMatch(/<span class="boot__cell[^"]*"[^>]*>0\.01228/);
  });

  it("the track list has a narrow track for the gap", () => {
    expect(render(m21)).toMatch(/grid-template-columns:4ch minmax\(0, 1fr\) var\(--space-3\)( minmax\(0, 1fr\)){7}/);
  });

  it("the status bar ends on the engine's counts", () => {
    expect(render(m21)).toContain("7 matched · 1 mismatched");
  });

  it("KSBASE: no gap marker and no ghost", () => {
    const html = render(ksbase);
    expect(html).not.toContain("boot__gap");
    expect(html).not.toContain("boot__ghost");
  });
});
