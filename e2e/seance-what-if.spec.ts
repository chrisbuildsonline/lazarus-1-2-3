// The What-if on the 2002 allotment table (built by Kiro; controls polished after juror 6): a simulated
// change to one state's figure; the typed total does not follow. Nothing in the file or the counts moves.
import { expect, test } from "@playwright/test";

test("1440: change Vermont's figure, the typed total no longer agrees; nonsense input says so", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?sample=allotments");
  const panel = page.getByRole("region", { name: "What if" });
  await expect(panel).toContainText("Simulation only");
  const figure = panel.getByLabel("Figure it stands in for");
  const vermont = await figure.locator("option", { hasText: "Vermont" }).first().getAttribute("value");
  await figure.selectOption(vermont!);
  const value = panel.getByLabel("New value");
  await value.fill("12,5x");
  await expect(panel.getByRole("alert")).toHaveText(/That is not a number/);
  await value.fill("9000000");
  await expect(panel.getByRole("alert")).toHaveCount(0);
  await expect(panel.locator(".typed-totals__item")).toContainText("stays 1,272,032,000");
  await expect(page.locator(".tile--headline .tile__value")).toHaveText("100.0%");
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "e2e/screenshots/what-if-1440.png" });
});
