// Layout and dead-end fixes a reviewer found (fix round 2): each test is one finding.
import { expect, test } from "@playwright/test";

test("1440: All on the 1991 file shows row 44, not 43 empty rows", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await page.getByRole("tab", { name: /^All/ }).click();
  const grid = page.getByRole("grid");
  // Fix round 4: rows 44 to 46 (the data) are in view, and no empty row above them is.
  for (const r of [43, 44, 45]) await expect(grid.locator(`[role="gridcell"][data-col="21"][data-row="${r}"]`)).toBeInViewport({ ratio: 1 });
  const top = await grid.evaluate((el) => el.scrollTop);
  expect(top).toBe(43 * 36);
  await page.screenshot({ path: "e2e/screenshots/all-filter-1440.png" });
});

test("1440: the budget opens on its @SUM totals, with the program names in view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open a 1990s jobs budget/ }).click();
  const grid = page.getByRole("grid");
  // It opens on the @SUM totals with F13 ringed and in view; since juror 6 no drawer opens by itself.
  await expect(page.getByRole("complementary", { name: /^Cell / })).toHaveCount(0);
  await expect(grid.locator('[role="gridcell"][data-col="5"][data-row="12"]')).toHaveAttribute("aria-selected", "true");
  await expect(grid.locator('[role="gridcell"][data-col="0"][data-row="12"]')).toHaveText("TRAINING & EMPLOYMENT SERVICES");
  await expect(grid.locator('[role="gridcell"][data-col="0"][data-row="12"]')).toBeInViewport();
  await expect(grid.locator('[role="gridcell"][data-col="0"][data-row="10"]')).toBeInViewport();
  await expect(grid.locator('[role="gridcell"][data-col="5"][data-row="12"]')).toBeInViewport({ ratio: 1 });
  await expect(grid.locator('[role="gridcell"][data-col="5"][data-row="8"]')).toHaveText("TP 1984");
  expect(await grid.evaluate((el) => el.scrollLeft)).toBe(0);
  await page.screenshot({ path: "e2e/screenshots/budget-totals-1440.png" });
});

test("390: the budget sample opens on its sheet, no cell sheet over it (juror 6)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open a 1990s jobs budget/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "TEPBAH.WK1" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: /^Cell / })).toHaveCount(0);
  await page.screenshot({ path: "e2e/screenshots/budget-totals-390.png" });
});


test("1440: a long number shows at the column's width, never cut mid-number", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  const values = page.getByRole("grid").locator(".cell--formula .cell__value");
  await expect(values.first()).toBeVisible();
  const cut = await values.evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
  expect(cut).toBe(0);
});

test("1440: after the finding, the app points to the money file", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  // Fix round 4: first the second finding, a total typed by hand in a 2002 allotment table.
  await page.getByRole("button", { name: "Next: a total typed by hand in a 2002 federal table →" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "02DW.WK1" })).toBeVisible();
});

test("1440: no progress card flashes before the floppy boot", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("lazarus:floppy-boot"));
  await page.reload();
  const seen = await page.evaluate(async () => {
    let progress = false;
    const obs = new MutationObserver(() => {
      if (document.querySelector(".progress")) progress = true;
    });
    obs.observe(document.body, { childList: true, subtree: true });
    (document.querySelector(".summon__primary") as HTMLButtonElement).click();
    await new Promise((r) => setTimeout(r, 1500));
    obs.disconnect();
    return progress;
  });
  expect(seen).toBe(false);
});

test("390: after approve, the after-repair chip stays inside the totals card; the filters leave no tab alone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  const sheet = page.getByRole("dialog", { name: "Cell V44" });
  await sheet.locator(".drawer__back").getByRole("button", { name: "Approve repair" }).click();
  await sheet.getByRole("button", { name: "Back to list" }).click();
  const card = (await page.locator(".totals").boundingBox())!;
  const chip = (await page.locator(".tile__after").boundingBox())!;
  expect(chip.x + chip.width).toBeLessThanOrEqual(card.x + card.width);
  const tops = await page.locator(".filters .tab").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  const rows = new Map<number, number>();
  for (const t of tops) rows.set(t, (rows.get(t) ?? 0) + 1);
  expect([...rows.values()].every((n) => n >= 2)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("390: the Macros top bar is not clipped by Download XLSX", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await page.getByRole("tab", { name: /^Macros/ }).click();
  const brand = (await page.locator(".topbar__brand").boundingBox())!;
  const dl = (await page.getByRole("button", { name: "Download XLSX" }).boundingBox())!;
  expect(brand.x + brand.width).toBeLessThanOrEqual(dl.x);
  expect(dl.x + dl.width).toBeLessThanOrEqual(390);
});

test("1440: the budget's totals keep their separators and nothing in the grid is cut", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: /Open a 1990s jobs budget/ }).click();
  const grid = page.getByRole("grid");
  await expect(grid.locator('[role="gridcell"][data-col="5"][data-row="10"] .cell__value')).toHaveText("3,231,510");
  const cut = await grid.locator(".cell--formula .cell__value").evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth).length);
  expect(cut).toBe(0);
});
