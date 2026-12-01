// The slash-menu tree (menu-tree spec, requirements 1 to 6). Sources: .kiro/specs/menu-tree/evidence.md.
import { describe, expect, it } from "vitest";
import { MENU_ROOT, type MenuEntry } from "../../../src/macro/menu.ts";

type Visit = { entry: MenuEntry; path: string[]; siblings: readonly MenuEntry[] };
function walk(entries: readonly MenuEntry[], path: string[] = []): Visit[] {
  return entries.flatMap((entry) => [{ entry, path: [...path, entry.name], siblings: entries }, ...walk(entry.children ?? [], [...path, entry.name])]);
}
const all = walk(MENU_ROOT);
const find = (...names: string[]): MenuEntry | undefined => {
  let level: readonly MenuEntry[] = MENU_ROOT;
  let hit: MenuEntry | undefined;
  for (const n of names) {
    hit = level.find((e) => e.name === n);
    if (!hit) return undefined;
    level = hit.children ?? [];
  }
  return hit;
};
const names = (...path: string[]) => (path.length === 0 ? MENU_ROOT : (find(...path)?.children ?? [])).map((e) => e.name);

describe("MENU_ROOT", () => {
  it("is not empty", () => {
    expect(all.length).toBeGreaterThan(100);
  });
  it("every entry names a local source with a page", () => {
    for (const { entry, path } of all) expect(entry.source, path.join(" > ")).toMatch(/\b(R1A|R2QR|R23)\b.*\d/);
  });
  it("the key is the first character of the keyword, upper case (R1A p. 6-2)", () => {
    for (const { entry, path } of all) expect(entry.key, path.join(" > ")).toBe(entry.name[0]!.toUpperCase());
  });
  it("no two entries of one menu share a key (R1A p. 6-3)", () => {
    const menus = [MENU_ROOT, ...all.map((v) => v.entry.children ?? [])];
    for (const m of menus) {
      const keys = m.map((e) => e.key);
      expect(new Set(keys).size, keys.join("")).toBe(keys.length);
    }
  });
  it("answer counts and Quit belong to choices without children; quits only on Quit", () => {
    for (const { entry, path } of all) {
      if (entry.prompts !== undefined || entry.quits) expect(entry.children, path.join(" > ")).toBeUndefined();
      if (entry.quits) expect(entry.name).toBe("Quit");
    }
  });
  it("a menu stays open exactly when it has a Quit choice (R1A p. 6-6; evidence.md)", () => {
    for (const { entry, path } of all) {
      const hasQuit = (entry.children ?? []).some((c) => c.name === "Quit" && c.quits);
      expect(Boolean(entry.stays), path.join(" > ")).toBe(hasQuit);
    }
  });
  it("has the root menu of R1A plus Add-In from R23", () => {
    expect(names()).toEqual(["Worksheet", "Range", "Copy", "Move", "File", "Print", "Graph", "Data", "Quit", "Add-In"]);
  });
  it("has the Print Printer menu of R1A, which stays open, and its Options menu", () => {
    expect(names("Print")).toEqual(["Printer", "File"]);
    expect(names("Print", "Printer")).toEqual(["Range", "Line", "Page", "Options", "Clear", "Align", "Go", "Quit"]);
    expect(find("Print", "Printer")?.stays).toBe(true);
    expect(find("Print", "Printer", "Options")?.stays).toBe(true);
    expect(names("Print", "Printer", "Options", "Other")).toEqual(["As-Displayed", "Cell-Formulas", "Formatted", "Unformatted"]);
    expect(find("Print", "File")?.children).toBeUndefined();
  });
  it("gives answer counts only where evidence.md has them", () => {
    const counted = all.filter((v) => v.entry.prompts !== undefined).map((v) => [v.path.join(" > "), v.entry.prompts]);
    expect(counted).toEqual([
      ["Range > Erase", 1],
      ["Print > Printer > Range", 1],
      ["Print > Printer > Line", 0],
      ["Print > Printer > Page", 0],
      ["Print > Printer > Options > Other > Unformatted", 0],
      ["Print > Printer > Align", 0],
      ["Print > Printer > Go", 0],
    ]);
  });
  it("uses the Release 2 names where they differ from 1A", () => {
    expect(names("Worksheet", "Column")).toEqual(["Set-Width", "Reset-Width", "Hide", "Display", "Column-Range"]);
    expect(names("Worksheet", "Column", "Column-Range")).toEqual(["Set-Width", "Reset-Width"]);
    expect(find("Worksheet", "Column-Width")).toBeUndefined();
    expect(find("Range", "Label")?.source).toMatch(/R2QR/);
    expect(find("Worksheet", "Global", "Label-Prefix")).toBeDefined();
  });
  it("leaves out the menus no source names", () => {
    expect(find("System")).toBeUndefined();
    expect(find("Worksheet", "Global", "Zero")).toBeUndefined();
    expect(find("Data", "Parse")).toBeUndefined();
  });
});
