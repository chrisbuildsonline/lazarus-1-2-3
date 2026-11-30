// bun run thumbnails: builds the app, takes real screenshots of it with Playwright
// (thumbnail/public/shots/, gitignored), then renders the compositions of thumbnail/ to
// docs/thumbnail.png (1500x1000), docs/youtube-thumb.png (1280x720) and docs/gallery/0N-*.png (1500x1000).
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright";

const APP = 4395;
const THUMB = 4396;
const SHOTS = "thumbnail/public/shots";

async function up(url: string, server: ChildProcess) {
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw new Error(`server for ${url} exited`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${url} did not start`);
}

const serve = (args: string[]) => spawn("bunx", ["vite", ...args, "--strictPort", "--host", "127.0.0.1"], { stdio: "ignore" });

async function shoot(browser: Browser) {
  const app = `http://127.0.0.1:${APP}/`;
  const off = { cookies: [], origins: [{ origin: `http://127.0.0.1:${APP}`, localStorage: [{ name: "lazarus:floppy-boot", value: "off" }] }] };
  const open = async (boot: boolean): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...(boot ? {} : { storageState: off }) });
    const page = await ctx.newPage();
    await page.goto(app);
    await page.waitForTimeout(500);
    return page;
  };
  // A boot frame, cropped to the drive, the screen and the count line.
  const boot = async (button: RegExp, at: number, name: string) => {
    const page = await open(true);
    await page.getByRole("button", { name: button }).click();
    await page.locator(".boot").waitFor();
    await page.waitForTimeout(at);
    await page.locator(".boot__screen").screenshot({ path: `${SHOTS}/${name}-screen.png` });
    const stage = (await page.locator(".boot__stage").boundingBox())!;
    const count = (await page.locator(".boot__count").boundingBox())!;
    const pad = 48;
    const clip = { x: stage.x - pad, y: stage.y - pad, width: stage.width + 2 * pad, height: count.y + count.height - stage.y + 2 * pad };
    await page.screenshot({ path: `${SHOTS}/${name}.png`, clip });
    await page.context().close();
  };
  await boot(/Open a real mismatch/, 3010, "boot-rise");
  await boot(/Summon the sample/, 2950, "boot-count");
  await boot(/Open a 1993 budget disk/, 2200, "budget");

  let page = await open(false);
  await page.getByRole("button", { name: "Summon the sample" }).click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/proof.png` });
  const [report] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download report (HTML)" }).click()]);
  const html = readFileSync((await report.path())!, "utf8");
  await page.context().close();

  page = await open(false);
  await page.getByRole("button", { name: /Open a real mismatch/ }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/mismatch.png` });
  const card = page.locator(".repair");
  await card.getByRole("button", { name: "Approve repair" }).click();
  await page.waitForTimeout(1200);
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/repair.png` });
  await page.context().close();

  page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await page.setContent(html);
  await page.screenshot({ path: `${SHOTS}/report.png` });
  await page.context().close();
}

async function render(browser: Browser) {
  const out: [string, string, number, number][] = [
    ["thumb", "docs/thumbnail.png", 1500, 1000],
    ["youtube", "docs/youtube-thumb.png", 1280, 720],
    ["01", "docs/gallery/01-boot.png", 1500, 1000],
    ["02", "docs/gallery/02-proof.png", 1500, 1000],
    ["03", "docs/gallery/03-mismatch.png", 1500, 1000],
    ["04", "docs/gallery/04-repair.png", 1500, 1000],
    ["05", "docs/gallery/05-budget.png", 1500, 1000],
    ["06", "docs/gallery/06-report.png", 1500, 1000],
    ["07", "docs/gallery/07-kiro.png", 1500, 1000],
  ];
  for (const [v, path, width, height] of out) {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce" })).newPage();
    await page.goto(`http://127.0.0.1:${THUMB}/?v=${v}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path, clip: { x: 0, y: 0, width, height } });
    await page.context().close();
    console.log(path);
  }
}

mkdirSync(SHOTS, { recursive: true });
mkdirSync("docs/gallery", { recursive: true });
if (spawnSync("bun", ["run", "build"], { stdio: "inherit" }).status !== 0) process.exit(1);
const preview = serve(["preview", "--port", String(APP)]);
const thumbs = serve(["--config", "thumbnail/vite.config.ts", "--port", String(THUMB)]);
const browser = await chromium.launch();
try {
  await up(`http://127.0.0.1:${APP}/`, preview);
  await shoot(browser);
  await up(`http://127.0.0.1:${THUMB}/`, thumbs);
  await render(browser);
} finally {
  await browser.close();
  preview.kill();
  thumbs.kill();
}
