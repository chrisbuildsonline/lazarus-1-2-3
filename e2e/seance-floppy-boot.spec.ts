// The floppy boot (floppy-boot acceptance): the one spec that clears the suite's opt-out. Opening one
// file plays the resurrection over the Sheet view: a labelled dialog with Skip focused, the page inert
// behind it, the count line from the engine's totals, gone in under 4 s with the focus on the h1.
// Skip and Escape end it at once; reduced motion shows one still frame with Continue; the opt-out key
// stops it. Axe, console and no sideways scroll at 1440 and 390, with PNGs of the frames.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name: `Raising ${name}` });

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

test("1440: the sample boots from the floppy, ends on the count, and hands the focus to the sheet", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  // The page's own clock times the boot, from the dialog's first frame to its last.
  await page.evaluate(() => {
    const w = window as unknown as { boot: { shown: number; hidden: number } };
    w.boot = { shown: 0, hidden: 0 };
    new MutationObserver(() => {
      const on = document.querySelector(".boot") !== null;
      if (on && !w.boot.shown) w.boot.shown = performance.now();
      if (!on && w.boot.shown && !w.boot.hidden) w.boot.hidden = performance.now();
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole("button", { name: "Summon the sample" }).click();
  const boot = dialog(page, "KSBASE.WK1");
  await expect(boot).toBeVisible();
  await expect(boot.getByRole("button", { name: "Skip" })).toBeFocused();
  await expect(page.locator(".page")).toHaveAttribute("inert", "");
  await expect(boot.locator(".floppy")).toHaveAttribute("aria-hidden", "true");
  // The text screen shows the cells as stored: the KS header label and a stored KSAV value.
  await expect(boot.locator(".boot__cell").filter({ hasText: /^KS$/ })).toBeVisible();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: "e2e/screenshots/boot-rise-1440.png" });
  await expect(boot.getByRole("status")).toHaveText("160 of 160 formulas matched");
  await page.screenshot({ path: "e2e/screenshots/boot-count-1440.png" });
  await expect(boot).toBeHidden({ timeout: 4000 });
  const { shown, hidden } = await page.evaluate(() => (window as unknown as { boot: { shown: number; hidden: number } }).boot);
  expect(hidden - shown).toBeLessThan(4000);
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeFocused();
  await expect(page.locator(".page")).not.toHaveAttribute("inert", "");
  // The sheet opens in its final state: the boot took the sweep's place.
  await expect(page.locator('.grid [data-sweep="unlit"]')).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Totals" }).getByRole("img")).toHaveAttribute("aria-label", "160 matched, 0 mismatched, 0 unverifiable");
  expect(errors).toEqual([]);
});

test("1440: axe on the boot, and every formula in the window rises with its real colour", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  const boot = dialog(page, "m21tab.wk3");
  await expect(boot).toBeVisible();
  await expect(boot.locator(".boot__cell.is-risen.is-mismatched")).toHaveCount(1);
  await expect(boot.locator(".boot__cell.is-risen.is-matched")).toHaveCount(7);
  // It ends on the finding: V44 rose last, red, and the line says why.
  await expect(boot.locator(".boot__count")).toHaveText("7 of 8 formulas matched · 1 mismatched");
  await expect(boot.locator(".boot__finding")).toHaveText("V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.");
  // (That V44 rises last is checked in tests/unit/ui/model/boot.test.ts.)
  await axe(page, "boot");
});

test("Skip and Escape end the boot at once", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(dialog(page, "KSBASE.WK1")).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(dialog(page, "KSBASE.WK1")).toBeHidden({ timeout: 300 });
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeFocused();

  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await expect(dialog(page, "m21tab.wk3")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page, "m21tab.wk3")).toBeHidden({ timeout: 300 });
  // The mismatch sample still opens on V44.
  await expect(page.getByRole("complementary", { name: "Cell V44" })).toBeVisible();
});

test("reduced motion: one still frame with Continue, nothing animated", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  const boot = dialog(page, "KSBASE.WK1");
  await expect(boot).toBeVisible();
  await expect(boot.getByRole("status")).toHaveText("160 of 160 formulas matched");
  await expect(boot.getByRole("button", { name: "Continue" })).toBeFocused();
  // The still frame is on screen, not faded out.
  expect(await boot.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  expect(await boot.locator(".boot__screen").evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 0).length);
  expect(running).toBe(0);
  await page.screenshot({ path: "e2e/screenshots/boot-reduced-1440.png" });
  await boot.getByRole("button", { name: "Continue" }).click();
  await expect(boot).toBeHidden();
});

test("the opt-out key turns it off", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("lazarus:floppy-boot", "off"));
  await page.reload();
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeVisible();
  await expect(page.locator(".boot")).toHaveCount(0);
});

test("390: the 1990s jobs budget boots and fits the phone, every @SUM proven", async ({ page }) => {
  const errors = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open a 1990s jobs budget/ }).click();
  const boot = dialog(page, "TEPBAH.WK1");
  await expect(boot).toBeVisible();
  const skip = boot.getByRole("button", { name: "Skip" });
  expect((await skip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(boot.getByRole("status")).toHaveText("246 of 246 formulas matched");
  await page.screenshot({ path: "e2e/screenshots/boot-stakes-390.png" });
  await expect(boot).toBeHidden({ timeout: 4000 });
  await expect(page.getByRole("heading", { level: 1, name: "TEPBAH.WK1" })).toBeVisible();
  await expect(page.locator(".sheet__meta")).toContainText("U.S. Department of Labor");
  expect(errors).toEqual([]);
});
