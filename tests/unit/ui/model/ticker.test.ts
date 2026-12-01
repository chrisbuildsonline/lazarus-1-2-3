import { describe, expect, it } from "vitest";
import { tickAt, TICK_MS } from "../../../../src/ui/model/ticker.ts";

// Magic UI's NumberTicker, as a pure function: the shown value t ms into a count from one figure to another.
describe("tickAt", () => {
  it("starts at the old figure, ends exactly on the new one, never goes past it and never goes back", () => {
    expect(tickAt(87.5, 100, 0)).toBe(87.5);
    expect(tickAt(87.5, 100, TICK_MS)).toBe(100);
    expect(tickAt(87.5, 100, TICK_MS * 3)).toBe(100);
    let last = 87.5;
    for (let t = 0; t <= TICK_MS; t += 16) {
      const v = tickAt(87.5, 100, t);
      expect(v).toBeGreaterThanOrEqual(last);
      expect(v).toBeLessThanOrEqual(100);
      last = v;
    }
  });

  it("shows tenths, as the headline does", () => {
    expect(String(tickAt(87.5, 100, TICK_MS / 2))).toMatch(/^\d+(\.\d)?$/);
  });
});
