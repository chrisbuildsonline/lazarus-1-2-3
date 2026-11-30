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
