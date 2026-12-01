// The CSS promises of the dead cell (dead-cell spec): a finite ghost flicker, cells that stay in their
// own slot while they rise, and no animation under reduced motion. Read from app.css as text; the
// token-only rules are in css-tokens.test.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/ui/styles/app.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The body of the first `{ ... }` after `header`, braces matched (so a keyframes block comes whole). */
function block(header: string | RegExp, from = 0): string {
  const rest = css.slice(from);
  const m = typeof header === "string" ? { index: rest.indexOf(header), 0: header } : rest.match(header);
  if (!m || m.index === undefined || m.index < 0) throw new Error(`no ${header} in app.css`);
  let i = rest.indexOf("{", m.index);
  const start = i + 1;
  for (let depth = 0; i < rest.length; i++) {
    if (rest[i] === "{") depth++;
    if (rest[i] === "}" && --depth === 0) return rest.slice(start, i);
  }
  throw new Error(`unbalanced ${header}`);
}

/** The bodies of every media block with this header. */
function mediaBlocks(header: string): string[] {
  const out: string[] = [];
  for (let i = css.indexOf(header); i >= 0; i = css.indexOf(header, i + header.length)) out.push(block(header, i));
  return out;
}

/** Every `selector { body }` at any depth whose selector matches, as [selector, body]. */
function rules(select: RegExp): [string, string][] {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!] as [string, string]).filter(([sel]) => select.test(sel));
}

/** The names of the keyframes that a declaration list animates. */
const animated = (body: string) => [...body.matchAll(/animation(?:-name)?:\s*([a-z][a-z0-9-]*)/g)].map((m) => m[1]!);

describe("the boot's ghost", () => {
  it("flickers three times at most: a finite count, a duration token, on the screen and after it", () => {
    const [, body] = rules(/\.boot:not\(\[data-phase="insert"\]\) \.boot__ghost$/)[0]!;
    expect(body).toMatch(/animation:\s*boot-ghost calc\(var\(--dur-slow\) \* 2\) steps\(1, end\) 3;/);
    expect(css).not.toMatch(/infinite/);
    // Outline on at the start of each blink, off at half time.
    const frames = block("@keyframes boot-ghost");
    expect(frames).toMatch(/0%\s*\{[^}]*outline-color:\s*var\(--status-mismatched-mark\)/);
    expect(frames).toMatch(/50%\s*\{[^}]*outline-color:\s*transparent/);
  });

  it("is a dashed outline in the mismatched mark colour", () => {
    const [, body] = rules(/^\.boot__ghost$/)[0]!;
    expect(body).toMatch(/outline:\s*1\.5px dashed var\(--status-mismatched-mark\)/);
  });

  it("does not animate at all under reduced motion", () => {
    expect(mediaBlocks("@media (prefers-reduced-motion: reduce)").join("\n")).toMatch(/\.boot__ghost[^{}]*\{[^}]*animation:\s*none/);
  });
});

describe("the boot's cells stay in their slot while they rise", () => {
  it("no rule on a boot cell animates a keyframes block that moves or scales it", () => {
    const cellRules = rules(/\.boot__cell/).filter(([sel]) => !/\.boot__text/.test(sel));
    expect(cellRules.length).toBeGreaterThan(3);
    for (const [sel, body] of cellRules) {
      for (const name of animated(body)) {
        expect(block(`@keyframes ${name}`), `${sel} animates ${name}`).not.toMatch(/transform|scale|translate/);
      }
    }
  });

  it("the rise moves the text inside the cell, whose box clips it", () => {
    const [, text] = rules(/\.boot__cell\.is-risen \.boot__text/)[0]!;
    expect(animated(text)).toEqual(["boot-rise"]);
    expect(block("@keyframes boot-rise")).toMatch(/translateY/);
    expect(rules(/^\.boot__cell$/)[0]![1]).toMatch(/overflow:\s*hidden/);
  });

  it("no boot cell casts a shadow outside its box", () => {
    for (const [sel, body] of rules(/\.boot__cell/)) expect(body, sel).not.toMatch(/box-shadow|drop-shadow/);
    expect(block("@keyframes boot-finding")).not.toMatch(/drop-shadow|box-shadow/);
  });
});

describe("the ghost in the grid", () => {
  it("is the same dashed outline as the boot's, and it does not animate", () => {
    const [, body] = rules(/^\.cell--ghost$/)[0]!;
    expect(body).toMatch(/outline:\s*1\.5px dashed var\(--status-mismatched-mark\)/);
    expect(body).not.toMatch(/animation/);
  });
});

describe("the restored cell", () => {
  it("is solid: the matched tint and a solid outline, not the ghost's dashes", () => {
    const [, body] = rules(/^\.cell--restored$/)[0]!;
    expect(body).toMatch(/background:\s*var\(--status-matched-bg\)/);
    expect(body).toMatch(/outline:\s*1\.5px solid var\(--status-matched-mark\)/);
    expect(body).not.toMatch(/dashed/);
  });

  it("raises its value inside its own box and settles a glow, once, in at most 500 ms", () => {
    const [, value] = rules(/^\.cell--restored \.cell__value$/)[0]!;
    const [, cell] = rules(/^\.cell--restored$/)[0]!;
    expect(animated(value)).toEqual(["restored-rise"]);
    expect(animated(cell)).toEqual(["restored-glow"]);
    for (const body of [value, cell]) {
      const m = /animation:\s*[a-z-]+ calc\(var\(--dur-slow\) \* (\d+)\) var\(--ease-out\) 1;/.exec(body);
      expect(m, body).not.toBeNull();
      // --dur-slow is 250 ms.
      expect(Number(m![1]) * 250).toBeLessThanOrEqual(500);
    }
    expect(block("@keyframes restored-rise")).toMatch(/translateY/);
    // The cell is placed by its own transform: the glow must not animate it.
    expect(block("@keyframes restored-glow")).not.toMatch(/transform/);
  });

  it("does not animate under reduced motion", () => {
    const reduce = mediaBlocks("@media (prefers-reduced-motion: reduce)").join("\n");
    expect(reduce).toMatch(/\.cell--restored[^{}]*\{[^}]*animation:\s*none/);
    expect(reduce).toMatch(/\.cell--restored \.cell__value[^{}]*\{[^}]*animation:\s*none/);
  });
});

describe("pinned columns", () => {
  it("rows and the header are flex lines, so a pinned cell sits in flow after the row number", () => {
    expect(rules(/^\.grid__row$/)[0]![1]).toMatch(/display:\s*flex/);
    expect(rules(/^\.grid__head$/)[0]![1]).toMatch(/display:\s*flex/);
  });

  it("a pinned cell sticks beside the row numbers on an opaque surface, and never sticks vertically", () => {
    const [, body] = rules(/^\.cell--pinned$/)[0]!;
    expect(body).toMatch(/position:\s*sticky/);
    expect(body).toMatch(/top:\s*auto/);
    expect(body).toMatch(/left:\s*calc\(var\(--grid-rowhead\) \+ var\(--pin\) \* var\(--grid-col\)\)/);
    expect(body).toMatch(/background:\s*var\(--surface\)/);
  });

  it("the pinned header sticks the same way", () => {
    const [, body] = rules(/^\.grid__colhead--pinned$/)[0]!;
    expect(body).toMatch(/position:\s*sticky/);
    expect(body).toMatch(/left:\s*calc\(var\(--grid-rowhead\) \+ var\(--pin\) \* var\(--grid-col\)\)/);
  });
});
