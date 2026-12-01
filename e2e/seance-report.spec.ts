// The Report tab (report-tab spec): a third step for every raised file, with the provenance report as it
// stands, the three downloads, and a formula table that never wraps and scrolls inside its own surface.
// Expected values come from fixtures/manifest.json, package.json, the engine on the fixture and the JSON
// download of the same page; never from the page under test. 1440x900 and 390x844, axe, screenshots.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, statSync } from "node:fs";
import { parseWorkbook } from "../src/parser/index.ts";
import { formatNumber } from "../src/ui/model/format-value.ts";
import { proposeRepair, TOLERANCE, verifyWorkbook } from "../src/verify/index.ts";
import { readXlsx } from "../tests/unit/helpers/xlsx-readback.ts";

const KSBASE = "fixtures/ksbase/KSBASE.WK1";
type Entry = { path: string; sha256: string };
const manifest = JSON.parse(readFileSync("fixtures/manifest.json", "utf8")) as { fixtures: Entry[] };
const { version } = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
const ksbase = manifest.fixtures.find((f) => f.path === KSBASE)!;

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

// The filter chips of the Sheet step are tabs too, so the step tabs are scoped to their own tablist.
const stepTabs = (page: Page) => page.getByRole("tablist", { name: "Steps" }).getByRole("tab");
const tab = (page: Page, name: string) => page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name, exact: true });
const rows = (page: Page) => page.locator(".report-table tbody tr");

async function openSample(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeVisible();
}

async function noSidewaysScroll(page: Page, width: number) {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
  expect(clientWidth).toBe(width);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

/** No cell wraps: each is nowrap and every row of the page has the same height (to the pixel). */
async function noCellWraps(page: Page) {
  const { styles, heights } = await page.locator(".report-table").evaluate((el) => ({
    styles: [...el.querySelectorAll("th, td")].map((c) => getComputedStyle(c).whiteSpace),
    heights: [...el.querySelectorAll("tbody tr")].slice(0, 60).map((r) => Math.round(r.getBoundingClientRect().height)),
  }));
  expect(new Set(styles)).toEqual(new Set(["nowrap"]));
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1);
}

async function save(page: Page, name: string): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name, exact: true }).click()]);
  return readFileSync(await download.path());
}

test("1440: the tab list has three tabs and arrow keys, Home and End move between them", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSample(page);
  await expect(stepTabs(page)).toHaveText(["Sheet", "Macros", "Report"]);
  await tab(page, "Sheet").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Macros")).toHaveAttribute("aria-selected", "true");
  await expect(tab(page, "Macros")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Report")).toHaveAttribute("aria-selected", "true");
  await expect(tab(page, "Report")).toBeFocused();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toBeVisible();
  await expect(page).toHaveTitle("Report · KSBASE.WK1 · Lazarus 1-2-3");
  await page.keyboard.press("ArrowRight");
  await expect(tab(page, "Sheet")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tab(page, "Report")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(tab(page, "Sheet")).toHaveAttribute("aria-selected", "true");
  await expect(page).toHaveTitle("KSBASE.WK1 · Lazarus 1-2-3");
  // The other tabs are out of the tab order; each tab is selected exactly when aria-selected says so.
  await expect(tab(page, "Report")).toHaveAttribute("tabindex", "-1");
});

test("1440: KSBASE report content, no wrapped cell, no sideways scroll, the same report as the download", async ({ page }) => {
  const errors = watch(page);
  const requests: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.protocol === "http:" || u.protocol === "https:") requests.push(`${r.method()} ${u.origin}`);
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSample(page);
  const origin = new URL(page.url()).origin;
  await tab(page, "Report").click();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toHaveCount(1);
  await expect(rows(page)).toHaveCount(160);

  // File facts.
  const fact = (label: string) => page.locator(".report__fact", { has: page.locator(".report__label", { hasText: new RegExp(`^${label}$`) }) }).locator(".report__value");
  await expect(fact("File")).toHaveText("KSBASE.WK1");
  await expect(fact("Format")).toHaveText("WK1");
  await expect(fact("Size")).toHaveText(`${formatNumber(statSync(KSBASE).size)} bytes`);
  await expect(fact("SHA-256")).toHaveText(ksbase.sha256);
  await expect(fact("Tool")).toHaveText(`lazarus-1-2-3 ${version}`);
  await expect(fact("Tolerance")).toHaveText(`relative ${TOLERANCE.relative}, absolute ${TOLERANCE.absolute}`);

  // As-found totals: 160 of 160 (verify_file on the fixture), no after-repair figure, no Repairs section.
  await expect(page.locator(".report__big")).toContainText("100.0%");
  await expect(page.locator(".report__count")).toHaveText(["Matched160", "Mismatched0", "Unverifiable0"]);
  await expect(page.getByText("Stored values were not changed.")).toBeVisible();
  await expect(page.locator(".report__after")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Repairs" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Macros" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Unsupported features" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Unknown opcodes" })).toBeVisible();
  await expect(page.getByText("None", { exact: true })).toHaveCount(2);

  // Table: headers, O3 with every stored digit, nothing wrapped.
  await expect(page.getByRole("region", { name: "Every formula of the report" })).toBeVisible();
  await expect(page.locator(".report-table thead th")).toHaveText(["Cell", "Lotus formula", "Excel formula", "Stored", "Recalculated", "Status", "Reason"]);
  const o3 = page.locator(".report-table tbody tr", { has: page.locator("td.report-cell--addr", { hasText: /^O3$/ }) });
  await expect(o3).toContainText("IF(N3=1,0.5*(J3+J4),FALSE())");
  await expect(o3).toContainText("@IF(N3=1,0.5*(J3+J4),@FALSE)");
  await expect(o3.locator("td").nth(3)).toHaveText("0.25153768659966846");
  await expect(o3.locator("td").nth(4)).toHaveText("0.25153768659966846");
  await expect(o3).toContainText("Matched");
  await noCellWraps(page);
  await noSidewaysScroll(page, 1440);

  // The table scrolls inside its surface at 1440 too: the right-edge fade says so while there is more, and goes at the end.
  const wrap = page.locator(".report-table-wrap");
  const region = page.getByRole("region", { name: "Every formula of the report" });
  const sizes = await region.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client);
  await expect(wrap).toHaveAttribute("data-more", "true");
  expect(await wrap.evaluate((el) => getComputedStyle(el, "::after").opacity)).toBe("1");
  await region.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await expect(wrap).toHaveAttribute("data-more", "false");
  expect(await wrap.evaluate((el) => getComputedStyle(el, "::after").opacity)).toBe("0");
  await region.evaluate((el) => (el.scrollLeft = 0));
  await expect(wrap).toHaveAttribute("data-more", "true");

  // The three downloads are here, once each, and the top bar has no second XLSX button.
  for (const name of ["Download report (HTML)", "JSON", "Download XLSX"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
  await axe(page, "ksbase report 1440");

  // The tab is the JSON report: same rows, same totals, same values.
  const json = JSON.parse((await save(page, "JSON")).toString("utf8")) as { rows: { address: string; cached: { v: number } }[]; totals: { formulas: number; matched: number }; source: { sha256: string } };
  expect(json.rows).toHaveLength(160);
  expect(await page.locator(".report-table tbody tr td.report-cell--addr").allTextContents()).toEqual(json.rows.map((r) => r.address));
  expect(json.totals).toMatchObject({ formulas: 160, matched: 160 });
  expect(json.source.sha256).toBe(ksbase.sha256);
  const html = (await save(page, "Download report (HTML)")).toString("utf8");
  expect(html).toContain(ksbase.sha256);
  const back = (await readXlsx(new Uint8Array(await save(page, "Download XLSX")))).cells;
  expect(back.get("O3")!.result).toBe(0.25153768659966846);

  // Privacy: every request was a same-origin GET.
  expect(requests.filter((r) => r !== `GET ${origin}`)).toEqual([]);
  expect(errors).toEqual([]);
});

test("1440: an approved repair shows in the report: after-repair figure, Repairs section, marked row, audit log", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  await expect(page.getByRole("complementary", { name: "Cell V44" })).toBeVisible();

  // As found: the report has no repairs.
  await tab(page, "Report").click();
  await expect(page).toHaveTitle("Report · m21tab.wk3 · Lazarus 1-2-3");
  await expect(rows(page)).toHaveCount(8);
  await expect(page.locator(".report__big")).toContainText("87.5%");
  await expect(page.locator(".report__count")).toHaveText(["Matched7", "Mismatched1", "Unverifiable0"]);
  await expect(page.locator(".report__after")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Repairs" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Sheets" })).toBeVisible();

  // Approve in the Sheet step, come back: the same tab now holds the decision.
  await tab(page, "Sheet").click();
  const grid = page.getByRole("grid");
  await grid.evaluate((el) => (el.scrollLeft = el.scrollWidth));
  await grid.locator('[role="gridcell"][aria-label^="V44,"]').click();
  await page.getByRole("complementary", { name: "Cell V44" }).locator(".repair").getByRole("button", { name: "Approve repair" }).click();
  await tab(page, "Report").click();

  await expect(page.locator(".report__big")).toContainText("87.5%");
  await expect(page.locator(".report__count")).toHaveText(["Matched7", "Mismatched1", "Unverifiable0"]);
  await expect(page.locator(".report__after")).toHaveText("100.0% after repair");
  await expect(page.getByRole("heading", { level: 2, name: "Repairs" })).toBeVisible();
  const item = page.locator(".report__item");
  await expect(item).toContainText("A!V44");
  await expect(item).toContainText("Approved by you");
  await expect(item).toContainText(`Restore C44 = ${repair.value}`);
  await expect(page.getByText("After the approved repairs: 7 matched, 1 repaired, 0 mismatched, 0 unverifiable.")).toBeVisible();
  await expect(page.locator(".report__log li")).toHaveText([/approve A!V44$/]);

  const row = page.locator(".report-row--repaired");
  await expect(row).toHaveCount(1);
  await expect(row.locator("td.report-cell--addr")).toHaveText("V44");
  await expect(row).toContainText("Mismatched");
  await expect(row).toContainText("Repaired by you");
  await expect(row.locator("td").nth(3)).toHaveText("0.012281069011234387");
  await expect(row.locator("td").nth(4)).toHaveText("ERR");

  await noCellWraps(page);
  await noSidewaysScroll(page, 1440);
  await axe(page, "m21 repaired report 1440");
  await page.screenshot({ path: "e2e/screenshots/report-tab-1440.png", fullPage: true });

  // The downloads carry the same decision.
  const json = JSON.parse((await save(page, "JSON")).toString("utf8")) as { repairs: { items: { cell: string; state: string }[] } };
  expect(json.repairs.items[0]).toMatchObject({ cell: "V44", state: "approved" });
  expect(errors).toEqual([]);
});

test("390: the phone report scrolls its table inside its own surface, keeps the Cell column, has no sideways page scroll", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openSample(page);
  await tab(page, "Report").click();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toBeVisible();
  await expect(page).toHaveTitle("Report · KSBASE.WK1 · Lazarus 1-2-3");
  await expect(page.locator(".topbar__view")).toHaveText("Report");
  await expect(page.locator(".step-tabs--under")).toBeVisible();
  await expect(rows(page)).toHaveCount(160);
  for (const name of ["Download report (HTML)", "JSON", "Download XLSX"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(1);
  await expect(page.locator(".report__big")).toContainText("100.0%");

  await noSidewaysScroll(page, 390);
  await noCellWraps(page);

  const region = page.getByRole("region", { name: "Every formula of the report" });
  await region.scrollIntoViewIfNeeded();
  const sizes = await region.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(sizes.scroll).toBeGreaterThan(sizes.client);
  await noSidewaysScroll(page, 390);

  // Scrolled sideways, the Cell column stays at the region's left edge.
  await region.evaluate((el) => (el.scrollLeft = 400));
  const edge = await region.evaluate((el) => {
    const left = el.getBoundingClientRect().left;
    const cell = el.querySelector("tbody tr td:first-child")!.getBoundingClientRect();
    return { regionLeft: left, cellLeft: cell.left, scrolled: el.scrollLeft };
  });
  expect(edge.scrolled).toBeGreaterThan(0);
  expect(Math.abs(edge.cellLeft - edge.regionLeft)).toBeLessThanOrEqual(1);
  await noSidewaysScroll(page, 390);
  await axe(page, "ksbase report 390");
  await region.evaluate((el) => (el.scrollLeft = 0));
  await page.getByRole("heading", { level: 2, name: "Every formula" }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/screenshots/report-tab-390.png" });
  expect(errors).toEqual([]);
});
