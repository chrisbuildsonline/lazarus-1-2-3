// Typed totals (hard-typed-totals spec): a typed number where the cells beside it are @SUM totals is shown as a finding
// in the Sheet view and in the Report tab and both report downloads, and the counts, the percentage and every stored
// value stay as they were. The file is built here from scripts/lib/wk1-writer.ts, so every expected number comes from
// the bytes written, never from the page. 1440x900 and 390x844, axe, screenshots in e2e/screenshots.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { writeWk1, type CellSpec } from "../scripts/lib/wk1-writer.ts";
import { readXlsx } from "../tests/unit/helpers/xlsx-readback.ts";
import { payload } from "./fixtures/seance-files.ts";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];
const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900 },
  { name: "390", width: 390, height: 844 },
] as const;

const WK1 = 0x0406;
const RET = 0x03;
const RANGE = 0x02;
const SUM = 0x50;
const u16 = (v: number) => [v & 0xff, (v >> 8) & 0xff];
/** @SUM of one range with absolute corners: range token, two corners, SUM with one argument, return. */
const sum = (col: number, r1: number, r2: number) => [RANGE, ...u16(col), ...u16(r1), ...u16(col), ...u16(r2), SUM, 0x01, RET];

// Three columns of figures in rows 1 to 3 and the column totals in row 4: A4 and C4 are @SUM, B4 is typed.
const COLUMNS = [
  [1, 2, 3],
  [10, 20, 30],
  [4, 5, 6],
];
const add = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const SUMS = COLUMNS.map(add);
/** A4 and C4: the only formulas written. B4 is a number. */
const FORMULAS = 2;

function budget(typedB4: number | null): Uint8Array {
  const cells: CellSpec[] = COLUMNS.flatMap((col, c) => col.map((value, r): CellSpec => ({ kind: "integer", col: c, row: r, value })));
  cells.push({ kind: "formula", col: 0, row: 3, cached: SUMS[0]!, rpn: sum(0, 0, 2) });
  if (typedB4 !== null) cells.push({ kind: "integer", col: 1, row: 3, value: typedB4 });
  cells.push({ kind: "formula", col: 2, row: 3, cached: SUMS[2]!, rpn: sum(2, 0, 2) });
  return writeWk1(WK1, cells);
}

const TYPED = 64;
const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const note = (page: Page) => page.getByRole("note", { name: "Typed totals" });
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name, exact: true });

async function raise(page: Page, name: string, bytes: Uint8Array) {
  await page.goto("/");
  await page.locator('input[type="file"][accept]').setInputFiles(payload(name, bytes));
  await expect(h1(page, name)).toBeVisible();
}

async function check(page: Page, testInfo: TestInfo, label: string) {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const severe = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(severe.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), label).toEqual([]);
  const path = `e2e/screenshots/${label}.png`;
  await page.screenshot({ path, fullPage: true });
  await testInfo.attach(label, { path, contentType: "image/png" });
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  expect(scrollWidth, `horizontal scroll on ${label}`).toBeLessThanOrEqual(clientWidth);
}

/** The counts the Sheet view shows: headline, bar, and the three tiles, once the verification sweep has finished counting. */
async function counts(page: Page) {
  const surface = page.getByRole("region", { name: "Totals" });
  const tiles = surface.locator(".tile__value:not(.tile__value--display)");
  // Two @SUM formulas were written, both stored right: the sweep ends on 2 matched.
  await expect(tiles).toHaveText([String(FORMULAS), "0", "0"]);
  await expect(surface.locator(".tile__value--display")).toHaveText("100.0%");
  return {
    headline: await surface.locator(".tile__value--display").textContent(),
    bar: await surface.getByRole("img").getAttribute("aria-label"),
    tiles: await tiles.allTextContents(),
  };
}

async function save(page: Page, name: string): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name, exact: true }).click()]);
  return readFileSync(await download.path());
}

test("the note lists the typed total with what its cells add up to, and the counts are the counts of the same file without it", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize(VIEWPORTS[0]);

  // The same sheet with B4 left empty: no finding, and these are the counts.
  await raise(page, "control.wk1", budget(null));
  await expect(note(page)).toHaveCount(0);
  const control = await counts(page);
  expect(control.tiles).toEqual(["2", "0", "0"]);

  await raise(page, "budget.wk1", budget(TYPED));
  await expect(note(page)).toBeVisible();
  await expect(note(page).getByRole("heading", { level: 2, name: "Typed totals" })).toBeVisible();
  await expect(note(page)).toContainText("1 typed number sits where the cells beside it are @SUM totals.");
  await expect(note(page).locator("li")).toHaveCount(1);
  await expect(note(page).locator("li")).toContainText(`B4 holds ${TYPED}. B1:B3 adds up to ${SUMS[1]} today.`);
  await expect(note(page).locator("li")).toContainText("Differs from the sum");
  await expect(note(page).locator("li")).toContainText("Stands in for SUM(B1:B3). Touches A4, one of 2 @SUM totals on its line.");
  await expect(note(page)).toContainText("The counts above are unchanged.");
  await expect(note(page)).toContainText("Only a plain @SUM of cells in one column or row, next to its figures, is recognised.");

  // Nothing the engine counts moved: headline, bar and tiles equal the control's, and the typed cell is still a plain number.
  expect(await counts(page)).toEqual(control);
  const grid = page.getByRole("grid");
  // Since fix round 4 the grid marks the typed cell and its name says so; its value and status are unchanged.
  await expect(grid.getByRole("gridcell", { name: `B4, ${TYPED}, typed total`, exact: true })).toHaveCount(1);
  await expect(page.locator(".sheet__meta")).toContainText("2 formulas");
  expect(errors).toEqual([]);
  await check(page, test.info(), "typed-totals-1440");
});

test("390: the same note on a phone, as a plain list that does not scroll sideways", async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[1]);
  await raise(page, "budget.wk1", budget(TYPED));
  await expect(note(page)).toBeVisible();
  await expect(note(page).locator("li")).toContainText(`B4 holds ${TYPED}. B1:B3 adds up to ${SUMS[1]} today.`);
  const box = await note(page).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect((await counts(page)).tiles).toEqual(["2", "0", "0"]);
  await check(page, test.info(), "typed-totals-390");
});

test("a typed number that equals its sum is flagged too, as agreeing today", async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0]);
  await raise(page, "agrees.wk1", budget(SUMS[1]!));
  await expect(note(page).locator("li")).toContainText(`B4 holds ${SUMS[1]}. B1:B3 adds up to ${SUMS[1]} today.`);
  await expect(note(page).locator("li")).toContainText("Agrees today");
  await expect(note(page).locator("li")).not.toContainText("Differs from the sum");
});

test("the Report tab and both downloads carry the finding; stored values and counts are as found", async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0]);
  await raise(page, "budget.wk1", budget(TYPED));
  await tab(page, "Report").click();
  await expect(page.getByRole("heading", { level: 2, name: "Typed totals" })).toBeVisible();
  const item = page.locator(".report__item", { hasText: "Sheet1!B4" });
  await expect(item).toContainText("Differs from the sum");
  await expect(item).toContainText(`B1:B3 adds up to ${SUMS[1]}`);
  await expect(page.getByText("The counts and stored values above are unchanged.")).toBeVisible();
  await expect(page.locator(".report__count")).toHaveText(["Matched2", "Mismatched0", "Unverifiable0"]);
  await expect(page.locator(".report-table tbody tr")).toHaveCount(2);
  await check(page, test.info(), "typed-totals-report-1440");

  const json = JSON.parse((await save(page, "JSON")).toString("utf8")) as {
    totals: { formulas: number; matched: number; mismatched: number; unverifiable: number };
    rows: { address: string; cached: { v: number }; status: string }[];
    hardTotals: { sheet: string; address: string; value: number; sum: number; agrees: boolean; expected: string; neighbour: string; peers: number }[];
  };
  expect(json.hardTotals).toHaveLength(1);
  expect(json.hardTotals[0]).toMatchObject({ sheet: "Sheet1", address: "B4", value: TYPED, sum: SUMS[1], agrees: false, expected: "SUM(B1:B3)", neighbour: "A4", peers: 2 });
  expect(json.totals).toMatchObject({ formulas: 2, matched: 2, mismatched: 0, unverifiable: 0 });
  expect(json.rows.map((r) => [r.address, r.cached.v, r.status])).toEqual([
    ["A4", SUMS[0], "matched"],
    ["C4", SUMS[2], "matched"],
  ]);

  const html = (await save(page, "Download report (HTML)")).toString("utf8");
  expect(html).toContain('<section id="hard-totals"><h2>Typed totals</h2>');
  expect(html).toContain("Sheet1!B4");
  expect(html).toContain("The counts and stored values above are unchanged.");

  // The XLSX holds the typed number as typed and the formulas with the values the file remembered.
  const back = (await readXlsx(new Uint8Array(await save(page, "Download XLSX")))).cells;
  expect(back.get("B4")!.value).toBe(TYPED);
  expect(back.get("A4")!.result).toBe(SUMS[0]);
  expect(back.get("C4")!.result).toBe(SUMS[2]);
});

test("a file without a typed total shows no note and no section, and the real budget raises no alarm", async ({ page }) => {
  await page.setViewportSize(VIEWPORTS[0]);
  await raise(page, "control.wk1", budget(null));
  await tab(page, "Report").click();
  await expect(page.getByRole("heading", { level: 2, name: "Typed totals" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download report (HTML)", exact: true })).toBeVisible();
  const html = (await save(page, "Download report (HTML)")).toString("utf8");
  expect(html).not.toContain("hard-totals");
  expect(JSON.parse((await save(page, "JSON")).toString("utf8"))).not.toHaveProperty("hardTotals");

  // The 1990s jobs budget (TEPBAH.WK1) is full of @SUM totals and none of them is typed over.
  await page.goto("/");
  await page.getByRole("button", { name: "Open a 1990s jobs budget" }).click();
  await expect(note(page)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Totals" }).locator(".tile__value--display")).toHaveText("100.0%");
});
