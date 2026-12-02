// The way home (fix round 3): the wordmark and "Open another file" go back to the start, and the
// browser's Back button does too, because opening a file pushes a history entry.
import { expect, test } from "@playwright/test";

const home = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Open the 1991 file" });

test("1440: Back, the wordmark and Open another file all go home", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
  // The file opens on V44's cell: the first Back closes the cell, the second goes home.
  await page.goBack();
  await expect(page.getByRole("complementary", { name: "Cell V44" })).toHaveCount(0);
  await page.goBack();
  await expect(home(page)).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/");

  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeVisible();
  await page.getByRole("link", { name: "Lazarus 1-2-3" }).click();
  await expect(home(page)).toBeVisible();

  await home(page).click();
  await page.locator(".repair").getByRole("button", { name: "Approve repair" }).click();
  await page.getByRole("button", { name: "Open another file" }).click();
  await expect(home(page)).toBeVisible();
  await expect(page).toHaveTitle(/^Raise a Lotus 1-2-3 file/);
  // Opening the same file again starts clean: the approval belonged to the visit that ended.
  await home(page).click();
  await expect(page.locator(".finding__eyebrow")).toHaveText("Stale result: it no longer checks out");
  await expect(page.locator(".tile__after")).toHaveCount(0);
  await page.screenshot({ path: "e2e/screenshots/navigation-1440.png" });
});

test("390: the wordmark goes home on a phone, and Back from the sheet does too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open another file" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/screenshots/navigation-390.png" });
  await page.getByRole("link", { name: "Lazarus 1-2-3" }).click();
  await expect(home(page)).toBeVisible();
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "KSBASE.WK1" })).toBeVisible();
  await page.goBack();
  await expect(home(page)).toBeVisible();
});

test("1440: Back steps back through the tabs, and the approval stays", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  const drawer = page.getByRole("complementary", { name: "Cell V44" });
  await drawer.getByRole("button", { name: "Approve repair" }).click();
  await page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name: "Report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toBeVisible();
  expect(new URL(page.url()).search).toBe("?sample=noaa");
  // Fix round 5: the tab replaced the cell's entry, so Back lands on the sheet, then one more goes home.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
  await expect(drawer).toHaveCount(0);
  await expect(page.locator(".tile__after")).toHaveText("100.0% after repair");
  await expect(page.locator(".finding__eyebrow")).toHaveText("Repaired by you");
  await page.goBack();
  await expect(home(page)).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
});

test("1440: closing the cell is a step back, so Back does not reopen it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  const drawer = page.getByRole("complementary", { name: "Cell V44" });
  await drawer.getByRole("button", { name: "Close cell details" }).click();
  await expect(drawer).toHaveCount(0);
  await page.goBack();
  await expect(home(page)).toBeVisible();
});

test("deep links: ?sample=noaa opens the 1991 file, and Back goes to the start", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?sample=budget");
  await expect(page.getByRole("heading", { level: 1, name: "TEPBAH.WK1" })).toBeVisible();
  await page.goto("/?sample=noaa");
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(home(page)).toBeVisible();
  await page.goto("/?sample=nonsense");
  await expect(home(page)).toBeVisible();
});

test("1440: from the Report tab, two Backs reach the start (fix round 5)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  await page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name: "Report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "m21tab.wk3" })).toBeVisible();
  await page.goBack();
  await expect(home(page)).toBeVisible();
});

test("1440: Replay the boot plays it even when the setting turned it off (fix round 5)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  await expect(page.getByRole("dialog", { name: /Raising/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Replay the boot" }).click();
  await expect(page.getByRole("dialog", { name: "Raising m21tab.wk3" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Raising m21tab.wk3" })).toBeHidden({ timeout: 6000 });
});

test("390: the landing shows all three sample cards and no cut-off view label (fix round 5)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForFunction(() => document.getAnimations().every((a) => (a as CSSAnimation).animationName !== "blur-fade" || a.playState === "finished"));
  for (const name of [/Summon the sample/, /Open a 1990s jobs budget/, /Open a 2002 allotment table/]) await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".topbar__view")).toHaveCount(0);
  await expect(page.getByText("Files never leave this browser.", { exact: false })).toBeInViewport();
  await page.screenshot({ path: "e2e/screenshots/landing-390.png" });
});

test("1440: with the drawer open, the header's controls never overlap, and Macros and Report take the click (juror 6)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await home(page).click();
  await expect(page.getByRole("complementary", { name: "Cell V44" })).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/header-1440.png" });
  const boxes = await page.locator(".topbar button, .topbar a, .topbar [role=tab]").evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      // A control clipped by its parent counts only for the part on screen.
      const p = (e.closest(".topbar__brand") ?? e.parentElement)!.getBoundingClientRect();
      return { name: e.textContent?.trim() || e.getAttribute("aria-label"), l: Math.max(r.left, p.left), r: Math.min(r.right, p.right), w: r.width, t: r.top, b: r.bottom };
    }),
  );
  for (const b of boxes) expect(b.r - b.l, `${b.name} is clipped`).toBeGreaterThanOrEqual(b.w - 1);
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, c] = [boxes[i]!, boxes[j]!];
      expect(a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1, `${a.name} overlaps ${c.name}`).toBe(false);
    }
  const steps = page.getByRole("tablist", { name: "Steps" });
  await steps.getByRole("tab", { name: /Macros/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Macros" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /Raising/ })).toHaveCount(0);
  await steps.getByRole("tab", { name: "Report" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Report" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /Raising/ })).toHaveCount(0);
});
