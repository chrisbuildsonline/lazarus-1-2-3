// The second real finding (fix round 4): in the Labor Department's 2002 allotment table the PY 2001
// "State Total" (C64) is a number typed by hand, while the PY 2002 total beside it (D64) is an @SUM.
// The detector (built by Kiro, hard-typed-totals spec) finds it; the counts stay 132 of 132 matched.
import { expect, test } from "@playwright/test";

test("1440: the 2002 allotment table opens on its typed total, and the counts do not move", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open a 2002 allotment table/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "02DW.WK1" })).toBeVisible();
  await expect(page.locator(".tile--headline .tile__value")).toHaveText("100.0%");
  const note = page.getByRole("note", { name: /Typed totals/ });
  await expect(note).toContainText("C64");
  await expect(note).toContainText("C73");
  // The grid opens on row 64: the typed C64 beside the @SUM in D64, marked as a typed total.
  await page.screenshot({ path: "e2e/screenshots/typed-total-1440.png" });
  const grid = page.getByRole("grid");
  const c64 = grid.locator('[role="gridcell"][data-col="2"][data-row="63"]');
  await expect(c64).toBeInViewport();
  await expect(c64).toHaveClass(/cell--typed-total/);
  await expect(c64).toHaveAccessibleName(/typed total/);
  // It opens on C64 itself, ringed, with no drawer, and its row label in column A is in view.
  await expect(c64).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("complementary", { name: /^Cell / })).toHaveCount(0);
  await expect(grid.locator('[role="gridcell"][data-col="0"][data-row="63"]')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "e2e/screenshots/typed-total-1440.png" });
});

test("1440: the 1991 finding leads on to the second one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await page.getByRole("button", { name: /Next: a total typed by hand/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "02DW.WK1" })).toBeVisible();
  await page.getByRole("button", { name: /Next: a 1990s federal budget/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "TEPBAH.WK1" })).toBeVisible();
});

test("390: the typed total shows on a phone, and ?sample=allotments links to it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?sample=allotments");
  await expect(page.getByRole("heading", { level: 1, name: "02DW.WK1" })).toBeVisible();
  // Juror 6: no cell sheet opens by itself over the typed-totals card on a phone.
  await expect(page.getByRole("dialog", { name: /^Cell / })).toHaveCount(0);
  const note = page.getByRole("note", { name: /Typed totals/ });
  await note.scrollIntoViewIfNeeded();
  await expect(note).toContainText("C64");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "e2e/screenshots/typed-total-390.png" });
});
