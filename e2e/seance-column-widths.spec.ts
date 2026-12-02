// Column widths (column-widths spec): the grid draws each column at the width the file stored for it
// (COLW1), and a wide number is shown whole when its column holds it.
import { expect, test, type Page } from "@playwright/test";

async function openFile(page: Page, path: string, title: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("button", { name: "Choose file" }).click()]);
  await chooser.setFiles(path);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
}

const widthOf = async (page: Page, letter: string) => {
  const box = await page.locator(".grid__colhead", { hasText: new RegExp(`^${letter}$`) }).boundingBox();
  return Math.round(box!.width);
};

test("1440: HIST01Z1.WK1 draws its columns at 13, 11, 11, 12 characters, not all at 9", async ({ page }) => {
  await openFile(page, "fixtures/omb-deficits-1993/HIST01Z1.WK1", "HIST01Z1.WK1");
  // 13, 11, 11 and 12 characters at 112 px per 9 characters (rounded).
  expect([await widthOf(page, "A"), await widthOf(page, "B"), await widthOf(page, "C"), await widthOf(page, "D")]).toEqual([162, 137, 137, 149]);
  // A number cell is as wide as its column (a label may run on over empty cells, so it is not compared).
  const b = await page.getByRole("grid").locator('[role="gridcell"][data-col="1"].cell--right').first().boundingBox();
  expect(Math.round(b!.width)).toBe(137);
  await page.screenshot({ path: "e2e/screenshots/column-widths-hist-1440.png" });
});

test("1440: 02DW.WK1 shows C64 as 1,272,032,000, not 1.2720E9", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // The deep link opens the file on its typed total, C64 (seance-typed-total.spec.ts).
  await page.goto("/?sample=allotments");
  await expect(page.getByRole("heading", { level: 1, name: "02DW.WK1" })).toBeVisible();
  const c64 = page.getByRole("grid").locator('[role="gridcell"][data-col="2"][data-row="63"]');
  await expect(c64).toBeInViewport();
  const value = c64.locator(".cell__value");
  await expect(value).toHaveText("1,272,032,000");
  await expect(value).not.toHaveAttribute("data-full", /.*/);
  // Column C is 17 characters, 212 px, and the number is not cut by an ellipsis.
  expect(Math.round((await c64.boundingBox())!.width)).toBe(212);
  expect(await value.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: "e2e/screenshots/column-widths-02dw-1440.png" });
});

test("1440: a file with no width records keeps the 112 px columns", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open the 1991 file" }).click();
  await expect(page.getByRole("grid")).toBeVisible();
  const head = await page.locator(".grid__colhead").first().boundingBox();
  expect(Math.round(head!.width)).toBe(112);
});
