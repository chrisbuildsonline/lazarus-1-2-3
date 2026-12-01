// The slash-menu tree in the Macros step (menu-tree spec, requirements 15, 16 and 18). The local
// model is routed to a 503, so the spec does not depend on fixtures/macros/recorded-explanations.json.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { payload } from "./fixtures/seance-files.ts";

const SOURCE =
  "Menu names from the Lotus 1-2-3 Release 1A manual (1983), checked against the Release 2 quick reference (1985) and the Release 2.3 Functions and Macros Guide (1991).";
const h1 = (page: Page, name: string) => page.getByRole("heading", { level: 1, name });
const options = (page: Page) => page.getByRole("listbox", { name: "Macros and unknown codes" }).getByRole("option");

async function download(page: Page, name: string): Promise<Buffer> {
  const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name, exact: true }).click()]);
  return readFileSync(await d.path());
}

test("macros.wk1: \\P reads as Print > Printer > Range, Go and Quit, with the source line; approving changes no XLSX byte", async ({ page }, testInfo) => {
  await page.route("http://localhost:11434/**", (route) => route.fulfill({ status: 503, headers: { "access-control-allow-origin": "*" }, body: "" }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.locator('input[type="file"][accept]').setInputFiles(payload("macros.wk1", readFileSync("fixtures/macros/macros.wk1")));
  await expect(h1(page, "macros.wk1")).toBeVisible();
  const xlsxBefore = await download(page, "Download XLSX");

  await page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name: "Macros 4" }).click();
  await expect(h1(page, "Macros")).toBeVisible();
  await options(page).filter({ hasText: "\\P" }).click();
  const detail = page.locator(".macro-detail");
  await expect(detail.locator(".macro-detail__title")).toHaveText("\\P");
  await expect(detail.locator(".macro-step__label")).toHaveText(["Print > Printer > Range", 'Type "A1..D8"', "Press Enter", "Print > Printer > Go", "Print > Printer > Quit"]);
  await expect(detail.locator(".macro-step__raw")).toHaveText(["/PPR", "A1..D8", "~", "G", "Q"]);
  await expect(detail.getByText(SOURCE)).toBeVisible();
  await expect(detail.getByText("Unknown menu key")).toHaveCount(0);

  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  await testInfo.attach("axe-menu-tree.json", { body: JSON.stringify(result.violations, null, 2), contentType: "application/json" });
  expect(result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await page.mouse.move(0, 0);
  await page.screenshot({ path: "e2e/screenshots/menu-tree-1440.png", animations: "disabled" });

  await detail.getByRole("button", { name: "Approve" }).click();
  await expect(page.locator(".macros__status")).toHaveText("3 waiting · 1 approved");
  await page.getByRole("tablist", { name: "Steps" }).getByRole("tab", { name: "Sheet" }).click();
  await expect(h1(page, "macros.wk1")).toBeVisible();
  expect((await download(page, "Download XLSX")).equals(xlsxBefore)).toBe(true);
});
