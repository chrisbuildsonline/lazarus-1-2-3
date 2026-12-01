// Small honesty and reach fixes (F22): the grid opens on the formulas, so a chip names the columns
// scrolled out of view on the left and brings them back; Download XLSX stays on the Macros step; the
// unsupported-file panel is announced.
import { expect, test } from "@playwright/test";

test("1440: KSBASE opens on its formulas, and a chip names columns A–D and shows them", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  const chip = page.getByRole("button", { name: /^Show columns A–[A-Z], scrolled out of view to the left$/ });
  await expect(chip).toBeVisible();
  await page.screenshot({ path: "e2e/screenshots/columns-chip-1440.png" });
  await chip.click();
  await expect(page.getByRole("grid").locator('[role="gridcell"][aria-label="A1, OBSERV"]')).toBeVisible();
  await expect(chip).toHaveCount(0);
});

test("Download XLSX is on the Macros step too", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await page.getByRole("tab", { name: /^Macros/ }).click();
  await expect(page.getByRole("button", { name: "Download XLSX" })).toBeVisible();
});

test("the unsupported-file panel is a polite live region", async ({ page }) => {
  await page.goto("/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choose file" }).click()]);
  await chooser.setFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByRole("status").filter({ hasText: "This is not a Lotus or dBase file this version can read." })).toBeVisible();
});

test("an empty Macros step offers the sample with macros, which opens on its queue", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await page.getByRole("tab", { name: /^Macros/ }).click();
  await expect(page.getByText("No macros in this file.")).toBeVisible();
  await page.getByRole("button", { name: "Open a sample with macros" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Macros" })).toBeVisible();
  await expect(page.locator(".macros__status")).toHaveText("4 waiting");
  await expect(page).toHaveTitle("Macros · macros.wk1 · Lazarus 1-2-3");
});

test("a worksheet saved as values only reads as stored, like a table: no status filters", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choose file" }).click()]);
  await chooser.setFiles("fixtures/omb-deficits-1993/HIST01Z1.WK1");
  await expect(page.getByRole("heading", { level: 1, name: "HIST01Z1.WK1" })).toBeVisible();
  await expect(page.locator(".totals")).toContainText("No formulas");
  await expect(page.locator(".totals")).toContainText("990 values shown as read");
  await expect(page.getByRole("tab", { name: /^Matched/ })).toHaveCount(0);
  // Its long title runs on over the empty cells, as 1-2-3 showed it.
  await expect(page.getByRole("grid").locator('[role="gridcell"][data-col="0"][data-row="0"]')).toHaveClass(/cell--spill/);
  await page.screenshot({ path: "e2e/screenshots/budget-1440.png" });
});
