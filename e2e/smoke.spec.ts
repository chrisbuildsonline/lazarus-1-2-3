import { expect, test } from "@playwright/test";

test("app loads with a heading and no console or page errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "This 1991 file remembers a number its own inputs can't produce." })).toBeVisible();
  expect(errors).toEqual([]);
});
