// The finding moment: the boot holds its finding card, the sheet carries it on as a banner over the
// grid, and on Approve the after-repair figure counts up from 87.5% to 100.0%.
import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("1440: the finding is held on the boot, then carried into the sheet, then the repair counts up", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  const boot = page.getByRole("dialog", { name: "Raising m21tab.wk3" });
  await expect(boot.locator(".boot__finding")).toBeVisible({ timeout: 8000 });
  await page.screenshot({ path: "e2e/screenshots/finding-boot-1440.png" });
  // The count holds at full opacity (the red cell 0.35 s, then the text 1.5 s) before the room fades,
  // and the sheet is hidden meanwhile.
  await expect(boot).toHaveCSS("animation-delay", "1.85s");
  await expect(page.locator(".page")).toHaveCSS("opacity", "0");
  // How long it is held (the 1.4 s count phase) is pinned by tests/unit/ui/model/boot.test.ts; a timed
  // check here flaked under a loaded machine.
  await expect(boot).toBeHidden({ timeout: 4000 });
  await expect(page.locator(".page")).toHaveCSS("opacity", "1");

  const banner = page.getByRole("note", { name: "Finding" });
  await expect(banner).toContainText("V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.");
  await expect(banner).toBeInViewport();
  await page.screenshot({ path: "e2e/screenshots/finding-banner-1440.png" });

  await page.locator(".repair").getByRole("button", { name: "Approve repair" }).click();
  await expect(banner.locator(".finding__eyebrow")).toHaveText("Repaired by you");
  await expect(banner).toContainText("C44 restored to 14.331");
  const chip = page.locator(".tile__after");
  await expect(chip).toHaveText("100.0% after repair", { timeout: 3000 });
  await page.screenshot({ path: "e2e/screenshots/finding-repaired-1440.png" });
});

test("390: the banner shows on a phone too, above the list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("lazarus:floppy-boot", "off"));
  await page.reload();
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await page.getByRole("dialog", { name: "Cell V44" }).getByRole("button", { name: "Back to list" }).click();
  const banner = page.getByRole("note", { name: "Finding" });
  await expect(banner).toContainText("C44 is gone");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await banner.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/screenshots/finding-banner-390.png" });
});

test("390: C44 shows as a cell, no toast covers the screen, no separator dangles", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("lazarus:floppy-boot", "off"));
  await page.reload();
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  const sheet = page.getByRole("dialog", { name: "Cell V44" });
  await sheet.locator(".drawer__back--repair").getByRole("button", { name: "Approve repair" }).click();
  // Fix round 4: on a phone the decision shows in place (the sheet's title says Repaired); no toast.
  await expect(sheet.locator(".drawer__title")).toContainText("Repaired");
  await expect(page.locator(".toast")).toHaveCount(0);
  await page.screenshot({ path: "e2e/screenshots/phone-approved-390.png" });
  await sheet.getByRole("button", { name: "Back to list" }).click();
  const cell = page.getByRole("note", { name: "Finding" }).locator(".finding__cell");
  await expect(cell).toBeVisible();
  await expect(cell).toHaveText("C44" + "14.331");
  await expect(page.locator(".sheet__sep--next")).toBeHidden();
  await expect(page.locator(".sheet__next")).toBeVisible();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "e2e/screenshots/phone-c44-390.png" });
});

test("reduced motion: the after-repair figure is there at once, no count", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("lazarus:floppy-boot", "off"));
  await page.reload();
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await page.locator(".repair").getByRole("button", { name: "Approve repair" }).click();
  await expect(page.locator(".tile__after")).toHaveText("100.0% after repair", { timeout: 100 });
});
