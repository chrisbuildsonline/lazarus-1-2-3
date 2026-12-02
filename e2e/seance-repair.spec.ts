// Approve a fix (approve-fix acceptance): on the real NOAA mismatch the drawer proposes restoring
// C44, worked out from the remembered V44. Approve turns V44 from red to green (Repaired, never
// Matched), restores C44 in the grid, adds the after-repair line, and the XLSX and the JSON report
// carry it; Undo puts everything back; Reject keeps the cell red. Expected numbers come from the
// engine on the fixture, never from the page. Axe and console checks, and a PNG of each state.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseWorkbook } from "../src/parser/index.ts";
import { proposeRepair, verifyWorkbook } from "../src/verify/index.ts";
import { formatNumber } from "../src/ui/model/format-value.ts";
import { readXlsx } from "../tests/unit/helpers/xlsx-readback.ts";

const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/noaa-ala-wai-m21/m21tab.wk3")));
const v44 = verifyWorkbook(workbook)[0]!.cells.find((c) => c.address === "V44")!;
const repair = proposeRepair(workbook.sheets[0]!.sheet, v44)!;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];

function watch(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function axe(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const severe = result.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
  expect(severe.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`), label).toEqual([]);
}

async function open(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Cell V44" })).toBeVisible();
}

const drawer = (page: Page) => page.getByRole("complementary", { name: "Cell V44" });
const card = (page: Page) => drawer(page).locator(".repair");

test("the engine proposes C44 = L44 / V44 before the page is asked", () => {
  expect(repair.input.address).toBe("C44");
  expect(repair.solve).toBe("C44 = L44 / V44");
  expect(repair.neighbours.map((n) => n.address)).toEqual(["C45", "C46"]);
});

test("1440: approve turns V44 green, restores C44, and the downloads carry it; undo puts it back", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);

  await expect(card(page)).toContainText(`Restore C44 = ${formatNumber(repair.value)}`);
  await expect(card(page)).toContainText("C44 = L44 / V44");
  await expect(card(page)).toContainText("Same column: C45 13.158, C46 14.688.");
  await expect(card(page)).toContainText("does not prove");
  await axe(page, "proposed");
  await page.screenshot({ path: "e2e/screenshots/repair-proposed-1440.png" });

  await card(page).getByRole("button", { name: "Approve repair" }).click();
  const grid = page.getByRole("grid");
  await expect(grid.locator('[role="gridcell"][aria-label^="V44,"]')).toHaveAttribute("aria-label", /Repaired$/);
  await expect(grid.locator('[role="gridcell"][aria-label^="V44,"]')).toHaveClass(/cell--repaired/);
  // C44 sits far left of V44: scroll there to see it restored, then back.
  await grid.evaluate((el) => (el.scrollLeft = 0));
  await expect(grid.locator('[role="gridcell"][data-col="2"][data-row="43"]')).toHaveClass(/cell--restored/);
  await expect(grid.locator('[role="gridcell"][data-col="2"][data-row="43"]')).toHaveAttribute("aria-label", `C44, restored by your approved repair, ${formatNumber(repair.value)}`);
  await grid.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await expect(drawer(page).locator(".drawer__title")).toContainText("Repaired");
  await expect(card(page).getByRole("heading", { name: "Repair approved" })).toBeVisible();
  await expect(card(page)).toContainText(/Approved at /);
  await expect(card(page).getByRole("button", { name: "Undo" })).toBeFocused();
  await expect(page.locator(".totals__note--repaired")).toHaveText("1 repaired by you. After repair: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable.");
  // As found stays as found.
  await expect(page.getByRole("region", { name: "Totals" }).getByRole("img")).toHaveAttribute("aria-label", "7 matched, 1 mismatched, 0 unverifiable, 1 of them repaired by you");
  // The repair pays off on the totals: the bar gets a repaired segment and 100.0% after repair.
  await expect(page.locator(".proof__seg--repaired")).toHaveCount(1);
  await expect(page.locator(".tile__after")).toHaveText("100.0% after repair");
  // The drawer tells the repaired story, not the as-found one: no ERR, no red "Why".
  await expect(drawer(page).locator(".stat__value")).toHaveText([formatNumber(0.012281069011234387), formatNumber(repair.recheck)]);
  await expect(drawer(page).locator(".drawer__cause--repaired")).toContainText("As found, C44 was empty");
  // Fix round 5: the decision shows in place (the card, the banner, the chip); no toast covers the grid.
  await expect(page.locator(".toast")).toHaveCount(0);
  await axe(page, "approved");
  await page.screenshot({ path: "e2e/screenshots/repair-approved-1440.png" });

  const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download XLSX" }).click()]);
  const sheet = (await readXlsx(new Uint8Array(readFileSync(await xlsx.path())))).cells;
  expect(sheet.get("C44")?.value).toBe(repair.value);
  expect(sheet.get("C44")?.note).toMatch(/^Back-solved by Lazarus 1-2-3 from the result this file remembers for V44/);

  const [json] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "JSON", exact: true }).click()]);
  const report = JSON.parse(readFileSync(await json.path(), "utf8"));
  expect(report.totals).toMatchObject({ matched: 7, mismatched: 1 });
  expect(report.repairs.items[0]).toMatchObject({ cell: "V44", input: "C44", state: "approved" });
  expect(report.repairs.events.map((e: { action: string }) => e.action)).toEqual(["approve"]);

  await card(page).getByRole("button", { name: "Undo" }).click();
  await expect(grid.locator('[role="gridcell"][aria-label^="V44,"]')).toHaveAttribute("aria-label", /Mismatched$/);
  await grid.evaluate((el) => (el.scrollLeft = 0));
  await expect(grid.locator('[role="gridcell"][data-col="2"][data-row="43"]')).toHaveAttribute("aria-label", "C44, empty. Input of V44 that the file no longer holds.");
  await expect(card(page).getByRole("button", { name: "Approve repair" })).toBeFocused();
  await expect(page.locator(".totals__note--repaired")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("1440: reject keeps V44 red and is logged", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await card(page).getByRole("button", { name: "Reject" }).click();
  await expect(page.getByRole("grid").locator('[role="gridcell"][aria-label^="V44,"]')).toHaveAttribute("aria-label", /Mismatched$/);
  await expect(card(page).getByRole("heading", { name: "Repair rejected" })).toBeVisible();
  await expect(card(page)).toContainText(/Rejected at .*The cell stays mismatched\./);
  // Undo, then approve: the audit log lists all three decisions in order.
  await card(page).getByRole("button", { name: "Undo" }).click();
  await card(page).getByRole("button", { name: "Approve repair" }).click();
  await expect(card(page).getByRole("list", { name: "Audit log of this repair" }).getByRole("listitem")).toHaveText([/rejected$/, /undone$/, /approved$/]);
  expect(errors).toEqual([]);
});

test("390: the phone sheet shows the repair and approves it", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  const sheet = page.getByRole("dialog", { name: "Cell V44" });
  await expect(sheet).toBeVisible();
  const box = sheet.locator(".repair");
  await box.getByRole("button", { name: "Approve repair" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/screenshots/repair-proposed-390.png" });
  await box.getByRole("button", { name: "Approve repair" }).click();
  await expect(sheet.locator(".drawer__title")).toContainText("Repaired");
  await expect(box.getByRole("button", { name: "Undo" })).toBeFocused();
  await axe(page, "phone approved");
  await page.screenshot({ path: "e2e/screenshots/repair-approved-390.png" });
  expect(errors).toEqual([]);
});

test("390: Approve is in the sheet's bottom bar, in thumb reach without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  const sheet = page.getByRole("dialog", { name: "Cell V44" });
  const bar = sheet.locator(".drawer__back");
  await expect(bar.getByRole("button", { name: "Approve repair" })).toBeInViewport();
  await bar.getByRole("button", { name: "Approve repair" }).click();
  await expect(sheet.locator(".drawer__title")).toContainText("Repaired");
  await expect(bar.getByRole("button", { name: "Approve repair" })).toHaveCount(0);
});

test("1440: Escape closes the drawer wherever the focus is", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  await expect(drawer(page)).toBeVisible();
  await page.locator("h1").first().focus();
  await page.keyboard.press("Escape");
  await expect(drawer(page)).toHaveCount(0);
});
