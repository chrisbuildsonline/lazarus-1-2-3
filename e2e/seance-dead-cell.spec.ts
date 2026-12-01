// The dead cell (dead-cell acceptance): on the real NOAA file m21tab.wk3, V44 = L44/C44 remembers a
// number but C44 is gone. The boot's text screen shows C, a gap, then the columns up to V, with C44 as
// a flickering dashed ghost; the grid pins C beside the row numbers while V44 is in view; Approve
// raises 14.331 into a solid green C44 and Undo brings the ghost back. Cells never overlap while they
// rise, and the status line never says "1 mismatched" before V44 has risen. Expected values come
// from the engine on the fixture. Axe and PNGs at 1440 and 390.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseWorkbook } from "../src/parser/index.ts";
import { formatNumber } from "../src/ui/model/format-value.ts";
import { proposeRepair, verifyWorkbook } from "../src/verify/index.ts";

const { workbook } = parseWorkbook(new Uint8Array(readFileSync("fixtures/noaa-ala-wai-m21/m21tab.wk3")));
const v44 = verifyWorkbook(workbook)[0]!.cells.find((c) => c.address === "V44")!;
const repair = proposeRepair(workbook.sheets[0]!.sheet, v44)!;
const GHOST_NAME = "C44, empty. Input of V44 that the file no longer holds.";
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];

function watch(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(`${m.type()}: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function axe(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const severe = result.violations.filter((x) => x.impact === "serious" || x.impact === "critical");
  expect(severe.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`), label).toEqual([]);
}

const boot = (page: Page) => page.getByRole("dialog", { name: "Raising m21tab.wk3" });
const heads = (page: Page) => page.locator(".boot__sheet > .boot__head:not(.boot__head--row)").allInnerTexts();
const rowHeads = (page: Page) => page.locator(".boot__sheet > .boot__head--row").allInnerTexts();
const cell = (page: Page, col: number, row: number) => page.getByRole("grid").locator(`[role="gridcell"][data-col="${col}"][data-row="${row}"]`);

async function openMismatch(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Open the 1991 file/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
}

test("the engine's view: V44 reads C44, which is empty, and the repair restores about 14.331", () => {
  expect(v44.inputs?.find((i) => i.address === "C44")?.kind).toBe("empty");
  expect(formatNumber(repair.value)).toMatch(/^14\.331/);
});

test.describe("the boot", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("1440: C, a gap, then P to V; C44 is a dashed ghost that flickers three times; five rows", async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open the 1991 file" }).click();
    await expect(boot(page)).toBeVisible();
    await expect(page.locator(".boot__ghost")).toBeVisible();

    expect(await heads(page)).toEqual(["C", "P", "Q", "R", "S", "T", "U", "V"]);
    expect(await rowHeads(page)).toEqual(["44", "45", "46", "47", "48"]);
    await expect(page.locator(".boot__gap")).toHaveCount(1);
    await expect(page.locator(".boot__gap")).toHaveAttribute("aria-hidden", "true");

    const ghost = page.locator(".boot__ghost");
    await expect(ghost).toHaveText("gone");
    // Its slot: column C, row 44 (the first row under the letters), left of the gap.
    const c = (await ghost.boundingBox())!;
    const gap = (await page.locator(".boot__gap").boundingBox())!;
    const p = (await page.locator(".boot__head", { hasText: /^P$/ }).boundingBox())!;
    expect(c.x + c.width).toBeLessThanOrEqual(gap.x + 1);
    expect(gap.x + gap.width).toBeLessThanOrEqual(p.x + 1);
    expect(await ghost.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("dashed");

    // Once the screen shows (after the Insert phase) the flicker runs three times, then stops. Polled,
    // not timed: under a loaded machine a fixed wait could land before or after it.
    await page.locator('.boot:not([data-phase="insert"])').waitFor();
    await expect
      .poll(() => ghost.evaluate((el) => el.getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, iterations: a.effect!.getComputedTiming().iterations }))), { intervals: [50] })
      .toEqual([{ name: "boot-ghost", iterations: 3 }]);
    await page.screenshot({ path: "e2e/screenshots/dead-cell-boot-1440.png" });
    await expect(boot(page)).toBeHidden({ timeout: 4000 });
    expect(errors).toEqual([]);
  });

  test("1440: while cells rise none covers another, and the status line says 1 mismatched only once V44 has risen", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open the 1991 file" }).click();
    await expect(boot(page)).toBeVisible();
    const samples = await page.evaluate(
      () =>
        new Promise<{ overlap: string[]; mismatchedShown: number; v44Risen: boolean; matchedRisen: number }[]>((resolve) => {
          const out: { overlap: string[]; mismatchedShown: number; v44Risen: boolean; matchedRisen: number }[] = [];
          const stop = performance.now() + 4500;
          const tick = () => {
            const dialog = document.querySelector(".boot");
            if (!dialog || performance.now() > stop) return resolve(out);
            const cells = [...dialog.querySelectorAll<HTMLElement>(".boot__cell")].map((el) => ({ el, r: el.getBoundingClientRect() }));
            const overlap: string[] = [];
            for (let i = 0; i < cells.length; i++)
              for (let j = i + 1; j < cells.length; j++) {
                const a = cells[i]!.r;
                const b = cells[j]!.r;
                if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) overlap.push(`${cells[i]!.el.textContent}|${cells[j]!.el.textContent}`);
              }
            const status = dialog.querySelector(".boot__bar--status")?.textContent ?? "";
            const mismatchedShown = Number(/(\d+) mismatched/.exec(status)?.[1] ?? 0);
            out.push({ overlap, mismatchedShown, v44Risen: dialog.querySelector(".boot__cell.is-risen.is-mismatched") !== null, matchedRisen: dialog.querySelectorAll(".boot__cell.is-risen.is-matched").length });
            setTimeout(tick, 40);
          };
          tick();
        }),
    );
    expect(samples.length).toBeGreaterThan(30);
    expect(samples.filter((s) => s.overlap.length > 0)).toEqual([]);
    // Never ahead of the screen: a mismatch on the status line means V44 is up.
    expect(samples.filter((s) => s.mismatchedShown > 0 && !s.v44Risen)).toEqual([]);
    // And the check had something to bite on: matched cells rose first, V44 last.
    expect(samples.some((s) => s.matchedRisen > 0 && !s.v44Risen && s.mismatchedShown === 0)).toBe(true);
    expect(samples.some((s) => s.v44Risen && s.mismatchedShown === 1)).toBe(true);
  });

  test("1440: after the boot the grid shows C44 as the ghost beside the row numbers, with V44 in view", async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open the 1991 file" }).click();
    await expect(boot(page)).toBeVisible();
    await expect(boot(page)).toBeHidden({ timeout: 5000 });

    const c44 = cell(page, 2, 43);
    await expect(c44).toBeVisible();
    await expect(c44).toHaveAttribute("aria-label", GHOST_NAME);
    await expect(c44).toHaveClass(/cell--ghost/);
    await expect(c44).toHaveClass(/cell--pinned/);
    await expect(c44).toHaveAttribute("aria-colindex", "4");
    await expect(c44).toHaveAttribute("aria-rowindex", "45");
    expect(await c44.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("dashed");
    const v = cell(page, 21, 43);
    await expect(v).toBeInViewport();

    // Right after the row numbers, and it stays there when the grid scrolls sideways.
    const rowhead = page.getByRole("grid").locator('[role="rowheader"]', { hasText: /^44$/ });
    const head = (await rowhead.boundingBox())!;
    const first = (await c44.boundingBox())!;
    expect(Math.abs(first.x - (head.x + head.width))).toBeLessThanOrEqual(2);
    expect(first.x).toBeLessThan((await v.boundingBox())!.x);
    const grid = page.getByRole("grid");
    for (const left of [0, 300, 900]) {
      await grid.evaluate((el, x) => (el.scrollLeft = x), left);
      await expect.poll(async () => Math.round((await c44.boundingBox())!.x)).toBe(Math.round(first.x));
    }
    // At scroll 0 nothing hides under the pinned column: A44 sits right of C44.
    await grid.evaluate((el) => (el.scrollLeft = 0));
    await expect(cell(page, 0, 43)).toBeVisible();
    expect((await cell(page, 0, 43).boundingBox())!.x).toBeGreaterThanOrEqual(first.x + first.width - 1);
    // The pinned header carries the letter.
    await expect(grid.locator(".grid__colhead--pinned")).toHaveText("C");
    await grid.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    await expect(v).toBeInViewport();
    await axe(page, "grid with the ghost, 1440");
    await page.screenshot({ path: "e2e/screenshots/dead-cell-grid-1440.png", animations: "disabled" });
    expect(errors).toEqual([]);
  });

  test("390: the boot shows C, a gap and T to V, the ghost and five rows, fits the phone, and ends on the sheet of V44", async ({ page }) => {
    const errors = watch(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: /Open the 1991 file/ }).click();
    await expect(boot(page)).toBeVisible();
    await expect(page.locator(".boot__ghost")).toBeVisible();
    expect(await heads(page)).toEqual(["C", "T", "U", "V"]);
    expect(await rowHeads(page)).toEqual(["44", "45", "46", "47", "48"]);
    await expect(page.locator(".boot__gap")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const screen = (await page.locator(".boot__screen").boundingBox())!;
    expect(screen.x + screen.width).toBeLessThanOrEqual(390);
    await page.waitForTimeout(1000);
    await axe(page, "boot with the ghost, 390");
    await page.screenshot({ path: "e2e/screenshots/dead-cell-boot-390.png" });
    await expect(boot(page)).toBeHidden({ timeout: 5000 });
    // The phone has the status list, not the grid: V44's sheet names C44 as the cell that is gone.
    const sheet = page.getByRole("dialog", { name: "Cell V44" });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator(".drawer__input.is-missing")).toHaveText(/C44\s*empty/);
    await expect(page.locator(".grid")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("reduced motion: the ghost is on and does not flicker", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("button", { name: "Open the 1991 file" }).click();
    const ghost = page.locator(".boot__ghost");
    await expect(ghost).toBeVisible();
    expect(await ghost.evaluate((el) => ({ name: getComputedStyle(el).animationName, style: getComputedStyle(el).outlineStyle, anims: el.getAnimations().length }))).toEqual({ name: "none", style: "dashed", anims: 0 });
  });

  test("KSBASE.WK1 boots as before: no gap, no ghost, no pinned column", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.getByRole("button", { name: "Summon the sample" }).click();
    await expect(page.getByRole("dialog", { name: "Raising KSBASE.WK1" })).toBeVisible();
    await expect(page.locator(".boot__gap, .boot__ghost")).toHaveCount(0);
    expect(await rowHeads(page)).toHaveLength(12);
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeFocused();
    await expect(page.locator(".cell--pinned, .grid__colhead--pinned, .cell--ghost")).toHaveCount(0);
  });
});

test("1440: the file opens with C44 pinned and the ghost, keyboard moves into it without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMismatch(page);
  const grid = page.getByRole("grid");
  await expect(cell(page, 2, 43)).toHaveClass(/cell--ghost/);
  await expect(cell(page, 21, 43)).toBeInViewport();
  // The chip names the columns that are neither pinned nor in view, and not C.
  const chip = page.getByRole("button", { name: /^Show columns .*scrolled out of view to the left$/ });
  if (await chip.count()) expect(await chip.getAttribute("aria-label")).not.toMatch(/\bC\b/);
  // Focus the pinned C44, then move right: D44 scrolls in beside it, never under it, and moving back
  // into the pinned column does not scroll.
  const c44 = cell(page, 2, 43);
  await c44.click();
  await expect(c44).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 3, 43)).toBeFocused();
  await expect(cell(page, 3, 43)).toBeInViewport();
  const pin = (await c44.boundingBox())!;
  expect((await cell(page, 3, 43).boundingBox())!.x).toBeGreaterThanOrEqual(pin.x + pin.width - 1);
  const before = await grid.evaluate((el) => el.scrollLeft);
  await page.keyboard.press("ArrowLeft");
  await expect(c44).toBeFocused();
  expect(await grid.evaluate((el) => el.scrollLeft)).toBe(before);
});

test("1440: Approve raises 14.331 into C44, which turns solid green; Undo brings the ghost back", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMismatch(page);
  const c44 = cell(page, 2, 43);
  await expect(c44).toHaveClass(/cell--ghost/);
  const ghostBackground = await c44.evaluate((el) => getComputedStyle(el).backgroundColor);

  await page.getByRole("complementary", { name: "Cell V44" }).getByRole("button", { name: "Approve repair" }).click();
  await expect(c44).toHaveClass(/cell--restored/);
  await expect(c44).not.toHaveClass(/cell--ghost/);
  await expect(c44).toHaveClass(/cell--pinned/);
  await expect(c44).toHaveAttribute("aria-label", `C44, restored by your approved repair, ${formatNumber(repair.value)}`);
  await expect(c44.locator(".cell__value")).toHaveText(/^14\.331/);
  // The animation plays once, then the cell is solid: a green tint and a solid outline.
  const names = await c44.evaluate((el) => [el, el.querySelector(".cell__value")!].flatMap((e) => e.getAnimations().flatMap((a) => (a instanceof CSSAnimation ? [`${a.animationName}:${a.effect!.getComputedTiming().iterations}`] : []))));
  expect(names.sort()).toEqual(["restored-glow:1", "restored-rise:1"]);
  await page.waitForTimeout(700);
  const solid = await c44.evaluate((el) => ({ outline: getComputedStyle(el).outlineStyle, bg: getComputedStyle(el).backgroundColor }));
  expect(solid.outline).toBe("solid");
  expect(solid.bg).not.toBe(ghostBackground);
  // The value stays inside its own box.
  const box = (await c44.boundingBox())!;
  const value = (await c44.locator(".cell__value").boundingBox())!;
  expect(value.y).toBeGreaterThanOrEqual(box.y - 1);
  expect(value.y + value.height).toBeLessThanOrEqual(box.y + box.height + 1);
  await axe(page, "restored");
  await page.screenshot({ path: "e2e/screenshots/dead-cell-restored-1440.png", animations: "disabled" });

  await page.getByRole("complementary", { name: "Cell V44" }).getByRole("button", { name: "Undo" }).click();
  await expect(c44).toHaveClass(/cell--ghost/);
  await expect(c44).not.toHaveClass(/cell--restored/);
  await expect(c44).toHaveAttribute("aria-label", GHOST_NAME);
  expect(errors).toEqual([]);
});

test("reduced motion: the restored cell is solid at once, with no animation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMismatch(page);
  await page.getByRole("complementary", { name: "Cell V44" }).getByRole("button", { name: "Approve repair" }).click();
  const c44 = cell(page, 2, 43);
  await expect(c44).toHaveClass(/cell--restored/);
  const state = await c44.evaluate((el) => ({ cell: getComputedStyle(el).animationName, value: getComputedStyle(el.querySelector(".cell__value")!).animationName, outline: getComputedStyle(el).outlineStyle }));
  expect(state).toEqual({ cell: "none", value: "none", outline: "solid" });
});
