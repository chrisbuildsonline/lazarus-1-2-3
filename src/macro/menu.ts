// The tables the step parser reads. Every entry names its source (evidence.md, items c and d).
// Q31 = Lotus 1-2-3 Release 3.1 Quick Reference, R4 = 1-2-3 Release 4 for Windows help (IBM mirror),
// FAQ = 123elf wiki. The slash-menu tree comes from the menu-tree spec (.kiro/specs/menu-tree/evidence.md):
// R1A = the Release 1A User's Manual (1983), command trees on index pp. I-1 to I-6, in
// design/refs/lotus-semantics/lotus123-bitsavers-manual.txt; R2QR = the 1-2-3 Quick Reference (1985),
// design/refs/lotus-semantics/lotus123-quickref.txt; R23 = the Release 2.3 Functions and Macros Guide
// (1991), design/refs/lotus-semantics/lotus123-r23-functions-macros-guide.txt.

export type MenuEntry = {
  /** The key typed to choose it: the keyword's first character, upper case (R1A p. 6-2). */
  key: string;
  /** The keyword as the manual prints it. */
  name: string;
  children?: readonly MenuEntry[];
  /** Enter-ended answers this choice asks for. Only where evidence.md shows it; unknown otherwise. */
  prompts?: number;
  describe?: (args: string[]) => string;
  /** This menu stays open after one of its choices: it has a Quit (R1A p. 6-6, evidence.md). */
  stays?: boolean;
  /** This choice leaves its menu. */
  quits?: boolean;
  source: string;
};

type More = Omit<Partial<MenuEntry>, "key" | "name" | "source">;
function entry(name: string, source: string, more: More = {}): MenuEntry {
  const stays = (more.children ?? []).some((c) => c.quits) || undefined;
  return { key: name[0]!.toUpperCase(), name, source, ...(stays ? { stays } : {}), ...more };
}
const tree = (page: string) => `R1A command trees, p. I-${page}`;
const leaves = (source: string, ...names: string[]) => names.map((n) => entry(n, source));
const quit = (source: string) => entry("Quit", source, { quits: true });

const FORMATS = (page: string) => [
  ...leaves(tree(page), "Fixed", "Scientific", "Currency", ",", "General", "+/-", "Percent"),
  entry("Date", tree(page), { children: leaves(tree(page), "1", "2", "3") }),
  entry("Text", tree(page)),
];
const RANGES = (page: string) => leaves(tree(page), "X", "A", "B", "C", "D", "E", "F");
const DATA_RANGES = (page: string) => leaves(tree(page), "A", "B", "C", "D", "E", "F");
const AXIS = entry("Y-axis", tree("5"), {
  children: [...leaves(tree("5"), "Automatic", "Manual", "Lower", "Upper", "Format"), quit(`${tree("5")} ("Return to options submenu")`)],
});

const WORKSHEET = entry("Worksheet", tree("1"), {
  children: [
    entry("Global", tree("1"), {
      children: [
        entry("Format", tree("1"), { children: FORMATS("1") }),
        entry("Label-Prefix", `${tree("1")}; R2QR p. 15 (/Worksheet Global Label-Prefix)`, { children: leaves(tree("1"), "Left", "Right", "Center") }),
        entry("Column-Width", `${tree("1")}; R23 p. 173 (/wgc)`),
        entry("Recalculation", tree("1"), { children: leaves(tree("1"), "Natural", "Columnwise", "Rowwise", "Automatic", "Manual", "Iteration") }),
        entry("Protection", tree("1"), { children: leaves(tree("1"), "Enable", "Disable") }),
        entry("Default", tree("1"), {
          children: [
            entry("Printer", tree("1"), {
              children: [...leaves(tree("2"), "Interface", "Auto-LF", "Left", "Right", "Top", "Bottom", "Page-Length", "Wait", "Setup"), quit(`${tree("2")} ("Return to Default submenu")`)],
            }),
            ...leaves(tree("2"), "Directory", "Status", "Update"),
            entry("Other", "R23 pp. 2, 178", {
              children: [
                entry("International", "R23 p. 2 (/Worksheet Global Default Other International Punctuation)", { children: [entry("Punctuation", "R23 p. 2")] }),
                entry("Add-In", "R23 p. 178 (/Worksheet Global Default Other Add-In Set)", { children: [entry("Set", "R23 p. 178")] }),
              ],
            }),
            quit(`${tree("2")} ("Return to Global submenu")`),
          ],
        }),
      ],
    }),
    entry("Insert", tree("2"), { children: leaves(`${tree("2")}; R23 p. 173 (/wic)`, "Column", "Row") }),
    entry("Delete", tree("2"), { children: leaves(`${tree("2")}; R23 p. 173 (/wdc)`, "Column", "Row") }),
    // Release 2 replaced 1A's Column-Width (Set, Reset) with Column (evidence.md "Where Release 2 differs").
    entry("Column", "R23 pp. 173, 175 (/wch, /wcd, /wccr; /Worksheet Column Set-Width)", {
      children: [
        entry("Set-Width", "R23 p. 175 (/Worksheet Column Set-Width)"),
        entry("Reset-Width", "R23 p. 173 (Reset-Width)"),
        entry("Hide", "R23 p. 173 (/wch)"),
        entry("Display", "R23 p. 173 (/wcd)"),
        entry("Column-Range", "R23 p. 173 (/Worksheet Column Column-Range)", { children: leaves("R23 p. 173 (Set-Width, /wccr Reset-Width)", "Set-Width", "Reset-Width") }),
      ],
    }),
    entry("Erase", `${tree("2")}; R23 p. 141 (/Worksheet Erase Yes)`, { children: [entry("Yes", "R23 p. 141")] }),
    entry("Titles", tree("2"), { children: leaves(tree("2"), "Both", "Horizontal", "Vertical", "Clear") }),
    entry("Window", tree("2"), { children: leaves(tree("2"), "Horizontal", "Vertical", "Sync", "Unsync", "Clear") }),
    entry("Status", tree("2")),
    entry("Learn", "R23 p. 105 (/Worksheet Learn Erase)", { children: [entry("Erase", "R23 p. 105")] }),
  ],
});

const RANGE = entry("Range", tree("2"), {
  children: [
    entry("Format", `${tree("2")}; R23 p. 123 (/rfd2, /rfc2)`, { children: [...FORMATS("2"), entry("Reset", tree("3"))] }),
    // 1A calls it Label-Prefix; Release 2 calls it Label (evidence.md).
    entry("Label", `R2QR p. 15 (/Range Label); ${tree("3")} (Label-Prefix)`, { children: leaves(tree("3"), "Left", "Right", "Center") }),
    entry("Erase", `${tree("3")} ("Erase contents of specified range"); R23 p. 150 (/reDATA_RANGE~)`, { prompts: 1 }),
    entry("Name", tree("3"), {
      children: [
        ...leaves(tree("3"), "Create", "Delete"),
        entry("Labels", `${tree("3")}; R23 p. 174 (/RNLD)`, { children: leaves(tree("3"), "Right", "Down", "Left", "Up") }),
        entry("Reset", tree("3")),
      ],
    }),
    ...leaves(tree("3"), "Justify", "Protect", "Unprotect", "Input"),
    ...leaves("R23 p. 119 (/Range Transpose, /Range Value)", "Value", "Transpose"),
  ],
});

const FILE = entry("File", tree("3"), {
  children: [
    entry("Retrieve", tree("3")),
    entry("Save", `${tree("3")}; R23 p. 146 (/fs)`),
    entry("Combine", tree("3"), { children: leaves(tree("3"), "Copy", "Add", "Subtract") }),
    entry("Xtract", tree("3"), { children: leaves(tree("3"), "Formulas", "Values") }),
    entry("Erase", tree("3"), { children: leaves(tree("3"), "Worksheet", "Print", "Graph") }),
    entry("List", tree("3"), { children: leaves(tree("3"), "Worksheet", "Print", "Graph") }),
    entry("Import", tree("4"), { children: leaves(tree("4"), "Text", "Numbers") }),
    entry("Directory", tree("4")),
    entry("Admin", "R23 p. 119 (/File Admin Link-Refresh)", { children: [entry("Link-Refresh", "R23 p. 119")] }),
  ],
});

const PRINT = entry("Print", tree("4"), {
  children: [
    entry("Printer", tree("4"), {
      children: [
        entry("Range", `${tree("4")} ("Set range to be printed"); R23 p. 175 (/pprLABEL~)`, { prompts: 1 }),
        entry("Line", `${tree("4")} ("Advance printer one line")`, { prompts: 0 }),
        entry("Page", `${tree("4")} ("Advance printer to top of next page")`, { prompts: 0 }),
        entry("Options", tree("4"), {
          children: [
            ...leaves(tree("4"), "Header", "Footer", "Margins"),
            entry("Borders", tree("4"), { children: leaves(tree("4"), "Columns", "Rows") }),
            ...leaves(tree("4"), "Setup", "Page-Length"),
            entry("Other", tree("4"), {
              children: [...leaves(tree("4"), "As-Displayed", "Cell-Formulas", "Formatted"), entry("Unformatted", `${tree("4")}; R23 p. 175 (oou)`, { prompts: 0 })],
            }),
            quit(`${tree("4")} ("Return to main Print menu"); R23 p. 175 ("leaves the /Print Printer Options menu")`),
          ],
        }),
        entry("Clear", tree("4"), { children: leaves(tree("4"), "All", "Range", "Borders", "Format") }),
        entry("Align", `${tree("4")}; R23 p. 175 ("selects Align")`, { prompts: 0 }),
        entry("Go", `${tree("4")}; R23 p. 176 (/ppgq)`, { prompts: 0 }),
        quit(`${tree("4")} ("Return to Ready mode"); R23 p. 176 (/ppgq)`),
      ],
    }),
    // 1A shows the Printer menu again after the file name; that prompt and menu are not sourced (evidence.md).
    entry("File", `${tree("4")} ("Print to disk file")`),
  ],
});

const GRAPH = entry("Graph", tree("4"), {
  children: [
    entry("Type", tree("4"), { children: leaves(tree("4"), "Line", "Bar", "XY", "Stacked-Bar", "Pie") }),
    ...RANGES("4"),
    entry("Reset", tree("5"), { children: [entry("Graph", tree("5")), ...RANGES("5"), quit(`${tree("5")} ("Return to main Graph menu")`)] }),
    ...leaves(tree("5"), "View", "Save"),
    entry("Options", tree("5"), {
      children: [
        entry("Legend", tree("5"), { children: DATA_RANGES("5") }),
        entry("Format", tree("5"), {
          children: [
            ...[entry("Graph", tree("5")), ...DATA_RANGES("5")].map((e) => ({ ...e, children: leaves(tree("5"), "Lines", "Symbols", "Both", "Neither") })),
            quit(`${tree("5")} ("Return to Options menu")`),
          ],
        }),
        entry("Titles", tree("5"), { children: leaves(tree("5"), "First", "Second", "Y-axis", "X-axis") }),
        entry("Grid", tree("5"), { children: leaves(tree("5"), "Horizontal", "Vertical", "Both", "Clear") }),
        entry("Scale", tree("5"), { children: [AXIS, { ...AXIS, key: "X", name: "X-axis" }, entry("Skip", tree("5"))] }),
        entry("Color", tree("5")),
        entry("B&W", tree("6")),
        entry("Data-Labels", tree("6")),
        quit(`${tree("6")} ("Return to main Graph menu")`),
      ],
    }),
    entry("Name", tree("6"), { children: leaves(tree("6"), "Use", "Create", "Delete", "Reset") }),
    quit(`${tree("6")} ("Return to Ready mode")`),
  ],
});

const DATA = entry("Data", tree("6"), {
  children: [
    entry("Fill", tree("6")),
    entry("Table", tree("6"), { children: leaves(tree("6"), "1", "2") }),
    entry("Sort", tree("6"), { children: [...leaves(tree("6"), "Data-Range", "Primary-Key", "Secondary-Key", "Reset", "Go"), quit(`${tree("6")} ("Return to Ready mode without sorting")`)] }),
    entry("Query", tree("6"), {
      children: [...leaves(tree("6"), "Input", "Criterion", "Output", "Find", "Extract", "Unique", "Delete", "Reset"), quit(`${tree("6")} ("Return to Ready mode")`)],
    }),
    entry("Distribution", tree("6")),
  ],
});

/** The 1-2-3 slash-menu tree (menu-tree spec). Release 2 names where they differ from 1A. */
export const MENU_ROOT: readonly MenuEntry[] = [
  WORKSHEET,
  RANGE,
  entry("Copy", `${tree("3")}; R23 p. 176 (/c)`),
  entry("Move", tree("3")),
  FILE,
  PRINT,
  GRAPH,
  DATA,
  entry("Quit", `${tree("6")} ("End 1-2-3 session")`),
  entry("Add-In", "R23 pp. 52, 178 (/Add-In Attach, Detach, Invoke)", { children: leaves("R23 pp. 52, 178", "Attach", "Detach", "Invoke") }),
];

type Label = (args: string[]) => string;
type KeyEntry = { label: Label; countable?: boolean; source: string };

const press = (name: string): KeyEntry["label"] => () => `Press ${name}`;
const FKEYS = "Q31 pp. 1-2 (function key; brace spelling one source at most)";

export const BRACE_KEYS: ReadonlyMap<string, KeyEntry> = new Map<string, KeyEntry>([
  ["GOTO", { label: ([to]) => `Go to ${to}`, source: "FAQ ({GOTO}A:A1~), one source" }],
  ["DOWN", { label: press("Down"), countable: true, source: "requirement 20; Q31 pp. 1-4 cursor keys" }],
  ["UP", { label: press("Up"), countable: true, source: "requirement 20; Q31 pp. 1-4 cursor keys" }],
  ["LEFT", { label: press("Left"), countable: true, source: "requirement 20; Q31 pp. 1-4 cursor keys; MX snippet {L}" }],
  ["RIGHT", { label: press("Right"), countable: true, source: "requirement 20; Q31 pp. 1-4 cursor keys; MX snippet {R}" }],
  ["EDIT", { label: press("Edit (F2)"), source: FKEYS }],
  ["CALC", { label: press("Calc (F9)"), source: FKEYS }],
  ["ABS", { label: press("Abs (F4)"), source: FKEYS }],
  ["NAME", { label: press("Name (F3)"), source: FKEYS }],
  ["WINDOW", { label: press("Window (F6)"), source: FKEYS }],
  ["QUERY", { label: press("Query (F7)"), source: FKEYS }],
  ["TABLE", { label: press("Table (F8)"), source: FKEYS }],
  ["GRAPH", { label: press("Graph (F10)"), source: FKEYS }],
  ["?", { label: () => "Wait for typing, until Enter is pressed", source: "requirement 20 (meaning not read in a manual)" }],
]);

const at = (args: string[]) => args.join(", ") || "...";

export const BRACE_COMMANDS: ReadonlyMap<string, { label: Label; source: string }> = new Map([
  ["BRANCH", { label: (a: string[]) => `Continue the macro at ${at(a)}`, source: "R4 10935; Q31 p. 19 /XG (two sources)" }],
  ["MENUBRANCH", { label: (a: string[]) => `Show the macro menu stored at ${at(a)}`, source: "Q31 p. 19 /XM; R4 10518 (two sources)" }],
  ["QUIT", { label: () => "End the macro", source: "Q31 p. 19 /XQ (one source)" }],
  ["RETURN", { label: () => "Return from the subroutine", source: "Q31 pp. 18-19 (one source)" }],
  ["IF", { label: (a: string[]) => `If ${a.join(",")} is true, run the rest of this line; otherwise go to the next line`, source: "Q31 p. 19 /XI; R4 10935 (two sources)" }],
  ["WAIT", { label: (a: string[]) => `Wait until ${at(a)}`, source: "Q31 p. 18; R4 10518 (two sources)" }],
  ["BEEP", { label: () => "Sound the bell", source: "R4 10518 (one source)" }],
  ["GETLABEL", { label: (a: string[]) => `Ask for text${a[0] ? ` with the prompt ${a[0]}` : ""} and put it in ${a[1] ?? "..."}`, source: "Q31 p. 19 /XL (one source)" }],
  ["GETNUMBER", { label: (a: string[]) => `Ask for a number${a[0] ? ` with the prompt ${a[0]}` : ""} and put it in ${a[1] ?? "..."}`, source: "Q31 p. 19 /XN (one source)" }],
  // LET is named by requirement 20 but was not found in a source; its label only repeats the macro's own text.
  ["LET", { label: (a: string[]) => `Put ${a.slice(1).join(",") || "..."} in ${a[0] ?? "..."}`, source: "requirement 20 (not found in a source, evidence.md d)" }],
]);
