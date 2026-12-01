import { describe, expect, it } from "vitest";
import { BRACE_COMMANDS, BRACE_KEYS, MENU_ROOT } from "../../../src/macro/menu.ts";
import { joinLines, parseSteps } from "../../../src/macro/steps.ts";

const labels = (text: string) => parseSteps(text).steps.map((s) => [s.kind, s.label]);

describe("parseSteps: braces, tilde, text", () => {
  const rows: [string, [string, string][]][] = [
    ["{GOTO}B2~", [["key", "Go to B2"]]],
    ["{DOWN 3}", [["key", "Press Down 3 times"]]],
    ["{DOWN}", [["key", "Press Down"]]],
    ["{EDIT}{CALC}", [["key", "Press Edit (F2)"], ["key", "Press Calc (F9)"]]],
    ["{?}", [["key", "Wait for typing, until Enter is pressed"]]],
    ["{BRANCH LOOP}", [["command", "Continue the macro at LOOP"]]],
    ["{QUIT}", [["command", "End the macro"]]],
    ["{LET A1,5}", [["command", "Put 5 in A1"]]],
    ["{IF B2>3}", [["command", "If B2>3 is true, run the rest of this line; otherwise go to the next line"]]],
    ["{FOO 1,2}", [["command", "Macro command FOO with 1, 2"]]],
    ["~", [["enter", "Press Enter"]]],
    ["Total", [["type", 'Type "Total"']]],
    ["{{}{}}{~}", [["type", 'Type "{"'], ["type", 'Type "}"'], ["type", 'Type "~"']]],
    ["{}", [["type", 'Type "{}"']]],
  ];
  for (const [text, expected] of rows) it(`${text}`, () => expect(labels(text)).toEqual(expected));

  it("keeps an unclosed brace as typed text with a diagnostic", () => {
    const r = parseSteps("ab{FOO");
    expect(r.steps.map((s) => [s.kind, s.raw, s.label])).toEqual([
      ["type", "ab", 'Type "ab"'],
      ["type", "{FOO", 'Type "{FOO"'],
    ]);
    expect(r.diagnostics).toEqual([{ code: "unclosed-brace", offset: 2, message: "the brace at offset 2 is not closed; the rest is kept as typed text" }]);
  });
  it("says a GOTO without its tilde is not finished", () => {
    expect(labels("{GOTO}B2")).toEqual([["key", "Go to B2 (not finished)"]]);
    expect(labels("{GOTO}B2{DOWN}").map((l) => l[1])).toEqual(["Go to B2 (not finished)", "Press Down"]);
  });
  it("gives each step its offset and the index of its line", () => {
    const { text, lineStarts } = joinLines(["{GOTO}A1~", "Total~"]);
    expect(text).toBe("{GOTO}A1~Total~");
    expect(lineStarts).toEqual([0, 9]);
    expect(parseSteps(text, lineStarts).steps.map((s) => [s.start, s.line])).toEqual([
      [0, 0],
      [9, 1],
      [14, 1],
    ]);
  });
  it("keeps the args and the upper-cased name", () => {
    expect(parseSteps("{let A1,5}").steps[0]).toMatchObject({ kind: "command", name: "LET", args: ["A1", "5"] });
  });
});

// menu-tree spec, requirements 7 to 14; keystrokes from .kiro/specs/menu-tree/evidence.md.
const raws = (text: string) => parseSteps(text).steps.map((s) => [s.kind, s.raw, s.label]);
const P = "Print > Printer";

describe("parseSteps: slash menus", () => {
  it("reads /PPRA1..D8~GQ as the menu path, the answer, Enter, Go and Quit", () => {
    expect(raws("/PPRA1..D8~GQ")).toEqual([
      ["menu", "/PPR", `${P} > Range`],
      ["type", "A1..D8", 'Type "A1..D8"'],
      ["enter", "~", "Press Enter"],
      ["menu", "G", `${P} > Go`],
      ["menu", "Q", `${P} > Quit`],
    ]);
    expect(parseSteps("/PPR").steps[0]).toMatchObject({ kind: "menu", path: ["Print", "Printer", "Range"] });
  });
  it("reads R23's mailing-label macro, lower case, through the Options menu and back (pp. 175-176)", () => {
    expect(raws("/pprLABEL~oouqaq")).toEqual([
      ["menu", "/ppr", `${P} > Range`],
      ["type", "LABEL", 'Type "LABEL"'],
      ["enter", "~", "Press Enter"],
      ["menu", "oou", `${P} > Options > Other > Unformatted`],
      ["menu", "q", `${P} > Options > Quit`],
      ["menu", "a", `${P} > Align`],
      ["menu", "q", `${P} > Quit`],
    ]);
    expect(raws("/ppgq").map((r) => r[2])).toEqual([`${P} > Go`, `${P} > Quit`]);
  });
  it("reads every keystroke R23 prints with its path", () => {
    const rows: [string, string][] = [
      ["/wgc", "Worksheet > Global > Column-Width"],
      ["/wch", "Worksheet > Column > Hide"],
      ["/wcd", "Worksheet > Column > Display"],
      ["/wccr", "Worksheet > Column > Column-Range > Reset-Width"],
      ["/wccs", "Worksheet > Column > Column-Range > Set-Width"],
      ["/wcs", "Worksheet > Column > Set-Width"],
      ["/wic", "Worksheet > Insert > Column"],
      ["/wdc", "Worksheet > Delete > Column"],
      ["/RNLD", "Range > Name > Labels > Down"],
      ["/re", "Range > Erase"],
      ["/rfd2", "Range > Format > Date > 2"],
      ["/rfc", "Range > Format > Currency"],
      ["/c", "Copy"],
      ["/fs", "File > Save"],
      ["/wey", "Worksheet > Erase > Yes"],
      ["/wle", "Worksheet > Learn > Erase"],
      ["/aa", "Add-In > Attach"],
    ];
    for (const [keys, path] of rows) expect(parseSteps(keys).steps[0], keys).toMatchObject({ kind: "menu", raw: keys, label: path });
  });
  it("reads the answer of Range Erase and then goes on as typed text (R23 p. 150)", () => {
    expect(raws("/reDATA_RANGE~{GOTO}A1~")).toEqual([
      ["menu", "/re", "Range > Erase"],
      ["type", "DATA_RANGE", 'Type "DATA_RANGE"'],
      ["enter", "~", "Press Enter"],
      ["key", "{GOTO}A1~", "Go to A1"],
    ]);
  });
  it("a brace key inside an answer keeps it open; a brace command ends the walk", () => {
    expect(raws("/ppr{?}~g").map((r) => r[2])).toEqual([`${P} > Range`, "Wait for typing, until Enter is pressed", "Press Enter", `${P} > Go`]);
    expect(raws("/ppr{QUIT}g").map((r) => [r[0], r[2]])).toEqual([
      ["menu", `${P} > Range`],
      ["command", "End the macro"],
      ["type", 'Type "g"'],
    ]);
  });
  it("after a choice with an unknown answer count, the rest is read as before", () => {
    expect(raws("/PPOHTitle~Q").map((r) => [r[0], r[2]])).toEqual([
      ["menu", `${P} > Options > Header`],
      ["type", 'Type "Title"'],
      ["enter", "Press Enter"],
      ["type", 'Type "Q"'],
    ]);
    expect(raws("/c{RIGHT 5}~LAST~").map((r) => [r[0], r[2]])).toEqual([
      ["menu", "Copy"],
      ["key", "Press Right 5 times"],
      ["enter", "Press Enter"],
      ["type", 'Type "LAST"'],
      ["enter", "Press Enter"],
    ]);
  });
  it("a key the menu lacks ends the walk; the keys after it are unknown as before", () => {
    expect(raws("/PPXY")).toEqual([
      ["menu", "/PP", P],
      ["unknown-key", "X", 'Unknown menu key "X"'],
      ["unknown-key", "Y", 'Unknown menu key "Y"'],
    ]);
    expect(raws("/ZP")).toEqual([
      ["unknown-key", "/Z", 'Unknown menu key "Z"'],
      ["unknown-key", "P", 'Unknown menu key "P"'],
    ]);
    expect(raws("/ppg!")).toEqual([
      ["menu", "/ppg", `${P} > Go`],
      ["unknown-key", "!", 'Unknown menu key "!"'],
    ]);
  });
  it("a tilde or brace in the middle of a walk ends it with the path so far", () => {
    expect(raws("/RE~")).toEqual([
      ["menu", "/RE", "Range > Erase"],
      ["enter", "~", "Press Enter"],
    ]);
    expect(raws("/R~{CALC}")).toEqual([
      ["menu", "/R", "Range"],
      ["enter", "~", "Press Enter"],
      ["key", "{CALC}", "Press Calc (F9)"],
    ]);
    expect(raws("/ppg~")).toEqual([
      ["menu", "/ppg", `${P} > Go`],
      ["enter", "~", "Press Enter"],
    ]);
  });
  it("a slash after typed text is typed too", () => {
    expect(labels("1/2~")).toEqual([["type", 'Type "1/2"'], ["enter", "Press Enter"]]);
  });
  it("a slash alone is an open menu with no key", () => {
    expect(labels("/")).toEqual([["unknown-key", "Open the menu (no key follows)"]]);
    expect(labels("/~")).toEqual([["unknown-key", "Open the menu (no key follows)"], ["enter", "Press Enter"]]);
  });
});

describe("menu.ts tables", () => {
  it("every entry names its source", () => {
    for (const [, e] of [...BRACE_KEYS, ...BRACE_COMMANDS]) expect(e.source.length).toBeGreaterThan(0);
    for (const e of MENU_ROOT) expect(e.source.length).toBeGreaterThan(0);
  });
  it("holds the menu tree (menu-tree spec)", () => {
    expect(MENU_ROOT.length).toBeGreaterThan(0);
  });
});
