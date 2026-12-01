// The Typed totals note's stylesheet block (hard-typed-totals requirement 18): tokens only (css-tokens.test.ts checks the
// whole file), no motion, long text wraps inside the note so a phone never scrolls sideways, and every class of the
// component is styled.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const MARK = "Typed totals (hard-typed-totals spec)";
const raw = readFileSync("src/ui/styles/app.css", "utf8");
const at = raw.indexOf(MARK);
const block = at < 0 ? "" : raw.slice(raw.lastIndexOf("/*", at)).replace(/\/\*[\s\S]*?\*\//g, "");

/** The declarations of every rule in the block whose selector list holds `selector` exactly, joined. */
function rule(selector: string): string {
  return [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.split(",").some((s) => s.trim() === selector)).map((m) => m[2]!).join(" ");
}

describe("the Typed totals block of app.css", () => {
  it("exists", () => {
    expect(at).toBeGreaterThan(0);
  });

  it("the note is a surface in the column: sunken, rounded, padded, and may shrink", () => {
    const d = rule(".typed-totals");
    expect(d).toMatch(/background:\s*var\(--surface\)/);
    expect(d).toMatch(/border-radius:\s*var\(--radius-lg\)/);
    expect(d).toMatch(/padding:\s*var\(--space-/);
    expect(d).toMatch(/min-width:\s*0/);
  });

  it("each finding wraps its text instead of widening the page", () => {
    const d = rule(".typed-totals__item");
    expect(d).toMatch(/flex-wrap:\s*wrap|display:\s*grid/);
    expect(rule(".typed-totals__text")).toMatch(/overflow-wrap:\s*anywhere/);
    expect(rule(".typed-totals__stands")).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("has no animation, transition or keyframes", () => {
    expect(block).not.toMatch(/animation|transition|@keyframes/);
  });

  it("styles every class of the component", () => {
    const view = readFileSync("src/ui/components/HardTotalsNote.tsx", "utf8");
    const used = new Set([...view.matchAll(/className="([^"]+)"/g)].flatMap((m) => m[1]!.split(/\s+/)));
    const defined = new Set([...raw.matchAll(/\.([a-z][a-z0-9_-]*)/gi)].map((m) => m[1]));
    expect([...used].filter((c) => c.startsWith("typed-totals") && !defined.has(c))).toEqual([]);
    expect(used.has("typed-totals")).toBe(true);
  });
});
