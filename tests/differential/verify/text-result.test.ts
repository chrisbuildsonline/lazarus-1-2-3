// The one real text result: gnome647171-1.wks A5 (text-results spec). Before the spec A5 was
// unverifiable (string-result); the file stores the text "Even" in the STRING record after it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseWk1 } from "../../../src/parser/index.ts";
import { verifyBytes } from "../../../src/verify/index.ts";

const manifest = JSON.parse(readFileSync("fixtures/manifest.json", "utf8")) as { fixtures: { path: string; format: string }[] };
const GNOME = "fixtures/libreoffice-wks-functions/gnome647171-1.wks";

describe("text results over the fixtures", () => {
  it("only gnome647171-1.wks A5 carries stored text, and no other WK1/WKS formula changed status", () => {
    const withText: string[] = [];
    for (const f of manifest.fixtures.filter((x) => x.format === "wk1" || x.format === "wks")) {
      const { sheet } = parseWk1(new Uint8Array(readFileSync(f.path)));
      for (const c of sheet.cells.values()) if (c.kind === "formula" && c.text !== undefined) withText.push(`${f.path}#${c.col},${c.row}`);
    }
    expect(withText).toEqual([`${GNOME}#0,4`]);
  });

  it("A5 is matched, exact: 4 of 4 formulas of the file", () => {
    const { verification } = verifyBytes(new Uint8Array(readFileSync(GNOME)), GNOME);
    expect(verification.totals).toMatchObject({ formulas: 4, matched: 4, mismatched: 0, unverifiable: 0, exact: 4 });
    expect(verification.cells.find((c) => c.address === "A5")).toMatchObject({ status: "matched", reason: { code: "exact" }, cached: { t: "str", v: "Even" } });
  });
});
