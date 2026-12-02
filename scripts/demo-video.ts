// Records the Devpost demo video (2 to 3 min) in the story-cards look, narrated by Chris's American voice clone over an
// original music bed. Every product shot is the live site (or LAZARUS_URL), driven by Playwright inside a browser window
// on the demo-styles stage (1080p, moving cursor, zoom onto what the voice is about), in a fresh browser profile, so
// localStorage is empty and the floppy boot always plays:
// the 1991 NOAA file boots and V44 turns red (the finding is held on screen while the voice explains it), the sheet with
// its banner, Approve repair and the after-repair figure climbing to 100.0%, the Report tab, then the second finding
// (?sample=allotments: two totals typed by hand in a 2002 Labor Department table) and the macro menu tree (/PPR).
// The hook and title slides use real screenshots of the live app, taken at the start of each run.
// The Kiro scene is a terminal slide built from what is in the repo: .kiro/, the custom agent's allowlist, the
// hard-typed-totals build transcript, the lotus-oracle MCP run and hook-log.txt, read and checked at render time.
// Needs bun, the voice-clone venv, ffmpeg/ffprobe and Playwright's chromium. Run from the repo root:
// bun run demo:video -> out/lazarus-demo.mp4 (plus out/demo-narration.txt with the timings; docs/demo-narration.txt
// keeps the words)
// --voice-only: speak and level the lines, nothing else
// --slides: a still of each slide in out/slides, no filming
// --remix: new music and a new edit from what is already in out/stems, no filming
// The edit is made in Concat (the user's editor) when it is installed: picture, voice and music on their own lanes.
import { chromium, type Browser, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// the shared demo helpers live next to the projects (hackathons/demo-styles), outside this repo, so they are loaded by
// path at run time and the typecheck does not need them
const STYLES = process.env.DEMO_STYLES || join(ROOT, '../../demo-styles');
type Pack = { id: string; theme: Record<string, string> };
type Slide = {
  kind?: 'cards' | 'title' | 'statement' | 'flow'; accent?: string; image?: string; steps?: { title: string; body?: string }[]; eyebrow?: string; title: string;
  lead?: string; cards?: { kicker?: string; title: string; body?: string }[]; links?: string[]; chips?: string[];
};
type Frame = { file: string; ms: number };
type Cut = { from: number; to: number };
const styles = async <T>(file: string) => (await import(join(STYLES, file))) as T;
const { concatEdit } = await styles<{ concatEdit(o: { name: string; capture: string; cuts?: Cut[]; lines: { file: string; at: number }[]; music: string; output: string; onProgress?: (st: { state: string; fraction?: number }) => void }): Promise<{ project: string; file: string } | null> }>('concat.mjs');
const { writeBed } = await styles<{ writeBed(file: string, seconds: number): string }>('music.mjs');
const { loadPack, resolveStyles, slideHtml } = await styles<{ loadPack(id: string): Pack; resolveStyles(): string[]; slideHtml(pack: Pack, slide: Slide): string }>('render.mjs');
const { stageHtml, startScreencast, writeConcat } = await styles<{
  stageHtml(pack: Pack, opts?: { url?: string }): string;
  startScreencast(page: Page, dir: string): Promise<() => Promise<Frame[]>>;
  writeConcat(frames: Frame[], opts: { t0: number; endMs: number; cuts?: Cut[]; fps?: number; file: string }): number;
}>('stage.mjs');
/** Runs a command and waits for it; `inherit` passes its stderr through. */
function sh(cmd: string[], inherit = false) {
  const r = spawnSync(cmd[0]!, cmd.slice(1), { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', inherit ? 'inherit' : 'pipe'] });
  return { exitCode: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const TMP = mkdtempSync(join(tmpdir(), 'lazarus-demo-'));
const OUT = join(ROOT, 'out');
const VOICE_DIR = join(OUT, 'voice'); // cache: the same line is not cloned twice
const SPEAK = join(homedir(), '.venvs/voice-clone/bin/python');
const SPEAK_SCRIPT = process.env.SPEAK_SCRIPT || '/home/chris/projects/cjintheloop/material/data/voice-clone/scripts/speak.py';
const BASE = (process.env.LAZARUS_URL || 'https://chrisbuildsonline.github.io/lazarus-1-2-3/').replace(/\/?$/, '/');
const SHOWN = BASE.replace(/^https?:\/\//, '');
const GITHUB = 'github.com/chrisbuildsonline/lazarus-1-2-3';
const WAIT = { timeout: 30_000 };
const MIN_SECS = 120;
const MAX_SECS = 175;
const VOICE_LUFS = -16; // every line is levelled to this before the mix
const BED_UNDER = Number(process.env.DEMO_MUSIC_UNDER_DB || 14); // the music sits this many dB (LUFS) under the voice, steady
const ZOOM_MS = 1150; // the stage's zoom transition, plus a frame
const REMIX = process.argv.includes('--remix');
const STEMS = join(OUT, 'stems');
const out = join(OUT, 'lazarus-demo.mp4');
type Clip = { file: string; ms: number };

const durationMs = (file: string) =>
  Math.round(Number(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).stdout.toString()) * 1000);
/** Integrated loudness (LUFS) of a file after an optional filter chain. */
function lufs(file: string, pre = '') {
  const err = sh(['ffmpeg', '-hide_banner', '-nostats', '-i', file, '-af', `${pre}${pre ? ',' : ''}loudnorm=print_format=json`, '-f', 'null', '-']).stderr.toString();
  const i = Number(err.match(/"input_i"\s*:\s*"(-?[\d.]+)"/)?.[1]);
  if (!Number.isFinite(i)) throw new Error(`could not measure the loudness of ${file}`);
  return i;
}

// ---- the end of every run: music, the edit and the file, from what filming left in out/stems ----
// out/stems: capture.mp4 (the whole take, no sound), voice/NN-<line>.wav (each line, levelled), voice.wav (the lines laid
// out), edit.json (the cut spans and where each line starts) and music.wav (made here, a steady BED_UNDER dB under the
// voice). Without Concat, ffmpeg makes the same cut. `--remix` runs only this.
type Edit = { seconds: number; cuts: { from: number; to: number }[]; lines: { line: string; file: string; at: number }[] };
async function finish() {
  const capture = join(STEMS, 'capture.mp4');
  const voice = join(STEMS, 'voice.wav');
  const music = join(STEMS, 'music.wav');
  if (!existsSync(capture) || !existsSync(join(STEMS, 'edit.json'))) throw new Error('nothing filmed in out/stems yet: run bun run demo:video first');
  const edit = JSON.parse(readFileSync(join(STEMS, 'edit.json'), 'utf8')) as Edit;
  // the edit ends 1.5 s after the last word: whatever the take ran on past that is cut off the end
  const lastWord = Math.max(...edit.lines.map((l) => l.at + durationMs(join(STEMS, l.file)) / 1000));
  const end = Math.round((lastWord + 1.5) * 30) / 30;
  if (end < edit.seconds) {
    const cutTotal = edit.cuts.reduce((s, c) => s + (c.to - c.from), 0);
    edit.cuts = [...edit.cuts, { from: end + cutTotal, to: durationMs(capture) / 1000 }];
    edit.seconds = end;
  }
  const bed = writeBed(join(TMP, 'bed.wav'), edit.seconds);
  const gain = lufs(voice) - BED_UNDER - lufs(bed);
  const mu = sh(['ffmpeg', '-y', '-v', 'error', '-i', bed, '-af', `volume=${gain.toFixed(2)}dB`, '-c:a', 'pcm_f32le', music], true);
  if (mu.exitCode) throw new Error('ffmpeg could not level the music');

  const cut = join(TMP, 'edit.mp4');
  const d = new Date();
  const stamp = `${d.toLocaleDateString('sv-SE')} ${d.toTimeString().slice(0, 5).replace(':', '')}`; // local time, as the user reads it
  let project = '';
  if (!process.env.DEMO_NO_CONCAT) {
    try {
      const r = await concatEdit({
        name: `Lazarus 1-2-3 demo ${stamp}`, capture, cuts: edit.cuts, music, output: cut,
        lines: edit.lines.map((l) => ({ file: join(STEMS, l.file), at: l.at })),
        onProgress: (st) => console.log(`Concat export: ${st.state} ${Math.round((st.fraction ?? 0) * 100)}%`),
      });
      project = r?.project ?? '';
    } catch (e) {
      console.log(`Concat edit failed, cutting with ffmpeg instead: ${(e as Error).message}`);
    }
  }
  if (!project) {
    const keep = edit.cuts.length ? `select='not(${edit.cuts.map((c) => `between(t,${c.from},${c.to})`).join('+')})',setpts=N/30/TB,` : '';
    const ff = sh(['ffmpeg', '-y', '-v', 'error', '-i', capture, '-i', voice, '-i', music, '-filter_complex', `[0:v]${keep}format=yuv420p[v];[1:a][2:a]amix=inputs=2:normalize=0[a]`,
      '-map', '[v]', '-map', '[a]', '-t', edit.seconds.toFixed(3), '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-c:a', 'pcm_f32le', '-f', 'mov', cut], true);
    if (ff.exitCode) throw new Error('ffmpeg could not cut the video');
  }
  // the finished file: the edit's sound to -15 LUFS (YouTube plays it at about that), peaks under -1 dBFS, picture untouched
  const ff = sh(['ffmpeg', '-y', '-v', 'error', '-i', cut, '-map', '0:v', '-map', '0:a',
    '-af', `volume=${(-15 - lufs(cut)).toFixed(2)}dB,alimiter=limit=0.89:attack=5:release=60:level=false`,
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], true);
  if (ff.exitCode) throw new Error('ffmpeg could not write the video');

  const probe = JSON.parse(sh(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', out]).stdout.toString());
  const v = probe.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
  const a = probe.streams.find((s: { codec_type: string }) => s.codec_type === 'audio');
  const dur = Number(probe.format.duration);
  const failures = [
    v?.width !== 1920 && `width ${v?.width}`,
    v?.height !== 1080 && `height ${v?.height}`,
    v?.codec_name !== 'h264' && `video codec ${v?.codec_name}`,
    !a && 'no audio stream',
    a?.channels !== 2 && `audio channels ${a?.channels}`,
    Math.abs(dur - edit.seconds) > 0.5 && `duration ${dur.toFixed(2)} s, the edit is ${edit.seconds.toFixed(2)} s`,
    !(dur >= MIN_SECS && dur <= MAX_SECS) && `duration ${dur.toFixed(1)} s, wanted ${MIN_SECS} to ${MAX_SECS}`,
  ].filter(Boolean);
  if (failures.length) { console.error(`demo video failed: ${failures.join('; ')}`); process.exit(1); }
  console.log(`demo video: ${out} (${v.width}x${v.height} ${v.codec_name}, ${a.codec_name} audio, ${dur.toFixed(1)} s, ${lufs(out).toFixed(1)} LUFS)`);
  console.log(project ? `edited in Concat: ${project} (music on its own lane, ${BED_UNDER} dB under the voice)` : `cut with ffmpeg; tracks in ${STEMS}`);
}
if (REMIX) {
  await finish();
  process.exit(0);
}

// ---- 1. the words. `say` is what the voice reads (spelled for the ear); `cap` is the short lower-third line ----
const LINES = {
  hook: {
    say: 'This number was saved in a spreadsheet in nineteen ninety-one. Today, its own formula can\'t produce it.',
  },
  title: {
    say: 'This is Lazarus one two three. It opens old Lotus files in your browser, and checks every formula against the number the file remembers.',
  },
  boot: {
    say: 'Here is that file, a real Noah worksheet from Honolulu. I open it, and each formula rises as it is checked.',
    cap: 'A real 1991 NOAA worksheet, checked as it boots',
    step: '01 The finding',
  },
  held: {
    say: 'Seven formulas turn green, and V forty-four turns red. It divides by C forty-four, and C forty-four is gone, so its stored result is stale.',
    cap: 'V44 remembers 0.01228107, but C44 is gone',
    step: '01 The finding',
  },
  repair: {
    say: 'The sheet keeps the finding on top. The drawer works out a fix: undo the division, and C forty-four must be fourteen point three three one. No model, no guess. It can\'t prove the cell ever held that value, so a person decides. I approve it.',
    cap: 'C44 = L44 / V44 = 14.331, and a person decides',
    step: '02 The repair',
  },
  approved: {
    say: 'The score climbs to a hundred percent after repair. C forty-four comes back, and V forty-four is green as repaired, not matched. The file as found never changes.',
    cap: 'Approved: 100.0% after repair, the file as found unchanged',
    step: '02 The repair',
  },
  report: {
    say: 'The Report tab keeps the proof: the file\'s hash, every formula\'s status, and my decision in the audit log.',
    cap: 'The report: SHA-256, every status, the audit log',
    step: '03 The proof',
  },
  search: {
    say: 'One finding is not enough. So we checked a hundred and one archived Labor Department budget files.',
  },
  allot: {
    say: 'None was wrong. But in this two thousand two table, two totals were typed in by hand, beside real sums. They still agree today, so it is a risk, not an error: change one state\'s figure, and these totals won\'t follow.',
    cap: 'Two totals typed by hand: they agree today, so a risk, not an error',
    step: '04 Second finding',
  },
  how: {
    say: 'Under the hood, a parser reads the bytes, each formula is rebuilt, and a small engine recalculates and compares. A model never touches a number.',
  },
  macros: {
    say: 'Macros become steps a person approves. They never run. Slash P P R reads as Print, then Printer, then Range, from the original manuals.',
    cap: '/PPR reads Print > Printer > Range, from the manuals',
    step: '05 Macros',
  },
  kiro: {
    say: 'Kiro wrote the specs and steering, and built six of the twenty features. Claude Code built the rest against its specs. For typed totals, Kiro got a short prompt. It wrote its own spec, then failing tests, then the code, and ran the checks. Its custom agent may run only thirteen exact commands. It checks real files through our lotus oracle M C P server, and its hooks log every file it writes.',
  },
  outro: {
    say: 'Lazarus one two three. Find out which numbers in an old file still hold. It is open source, and your file never leaves your browser.',
  },
} satisfies Record<string, { say: string; cap?: string; step?: string }>;
type Key = keyof typeof LINES;
/** Where a phrase starts in a line, as a share of the line (for steps timed to the words). */
const shareOf = (key: Key, phrase: string) => {
  const say = LINES[key].say;
  const at = say.indexOf(phrase);
  if (at < 0) throw new Error(`"${phrase}" is not in the ${key} line`);
  return at / say.length;
};
writeFileSync(join(ROOT, 'docs/demo-narration.txt'), `# Lazarus 1-2-3 demo video: the narration, in order (spoken by scripts/demo-video.ts)\n\n${(Object.keys(LINES) as Key[]).map((k) => `[${k}]\n${LINES[k].say}`).join('\n\n')}\n`);

// ---- 2. what the narration claims, checked against the repo before anything is filmed ----
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const kiroDir = join(ROOT, '.kiro');
const ls = (d: string) => readdirSync(join(kiroDir, d)).sort();
const SPECS = ls('specs');
const RUNS = readdirSync(join(ROOT, 'docs/kiro-runs')).filter((f) => f.endsWith('.txt')).sort();
// the features Kiro built end to end, one build transcript each (the menu tree's run is called slash-menus)
const BUILT = RUNS.filter((f) => f.startsWith('kiro-builds-')).map((f) => f.slice('kiro-builds-'.length, -4)).map((s) => (s === 'slash-menus' ? 'menu-tree' : s));
type Agent = { name: string; tools: string[]; toolsSettings: { execute_bash: { allowedCommands: string[] }; fs_write: { deniedPaths: string[] } }; hooks: Record<string, { command: string; matcher?: string }[]> };
const AGENT = JSON.parse(read('.kiro/agents/lazarus.json')) as Agent;
const ALLOWED = AGENT.toolsSettings.execute_bash.allowedCommands;
const HOOK_LOG = read('docs/kiro-runs/hook-log.txt').split('\n').filter(Boolean);
const BUILD_RUN = 'kiro-builds-hard-typed-totals.txt';
const MCP_RUN = 'mcp-lotus-oracle.txt';
{
  const devpost = read('docs/devpost.md');
  const readme = read('README.md');
  const fail = [
    SPECS.length !== 20 && `${SPECS.length} specs, the narration says twenty`,
    ls('steering').length !== 6 && `${ls('steering').length} steering files, the outro says 6`,
    BUILT.length !== 6 && `${BUILT.length} kiro-builds transcripts, the narration says six features`,
    BUILT.some((s) => !SPECS.includes(s)) && `a Kiro build has no spec: ${BUILT.join(', ')}`,
    !devpost.includes('built 6 of the 20 features') && 'docs/devpost.md no longer says Kiro built 6 of the 20 features',
    !readme.includes('Kiro built 6 features') && 'README.md no longer says Kiro built 6 features',
    ALLOWED.length !== 13 && `the agent allows ${ALLOWED.length} commands, the narration says thirteen`,
    !AGENT.tools.includes('@lotus-oracle') && 'the agent no longer has the lotus-oracle MCP server',
    !AGENT.hooks.postToolUse?.some((h) => h.matcher === 'fs_write' && h.command.includes('hook-log.txt')) && 'the agent has no postToolUse fs_write hook writing hook-log.txt',
    !HOOK_LOG.some((l) => / postToolUse fs_write /.test(l)) && 'hook-log.txt has no postToolUse line',
    !HOOK_LOG.some((l) => / stop /.test(l)) && 'hook-log.txt has no stop line',
    !readme.includes('101 distinct Lotus WK1 files') && 'README.md no longer says 101 Labor Department files were searched',
    !readme.includes('Their 6,852 formulas') && 'README.md no longer says 6,852 formulas (the search slide does)',
    !readme.includes('**none is mismatched**') && 'README.md no longer says none of the Labor Department formulas is mismatched',
    !readme.includes('found **2 typed totals in 1 of the 101 files**') && 'README.md no longer says 2 typed totals in 1 of the 101 files',
  ].filter(Boolean);
  // the build run: a short prompt, then its own spec before its tests, and its tests before its code
  const run = read(`docs/kiro-runs/${BUILD_RUN}`);
  const prompt = run.split('\n')[5] ?? '';
  const pos = (s: string) => run.indexOf(s);
  if (prompt.split(/\s+/).length > 140) fail.push(`${BUILD_RUN}: the prompt is not short`);
  if (!(pos('Creating requirements.md') > 0 && pos('Creating requirements.md') < pos('Creating hard-totals.test.ts') && pos('Creating hard-totals.test.ts') < pos('Creating hard-totals.ts'))) fail.push(`${BUILD_RUN} no longer shows spec, then tests, then code`);
  if (!run.includes('Running: bun run test') || !run.includes('Running: bun run typecheck')) fail.push(`${BUILD_RUN} no longer shows the checks`);
  const mcp = read(`docs/kiro-runs/${MCP_RUN}`);
  if (!mcp.includes('Running: @lotus-oracle/verify_file') || !mcp.includes('0.012281069011234387')) fail.push(`${MCP_RUN} no longer shows verify_file and V44's stored value`);
  if (fail.length) throw new Error(`the narration and the repo disagree:\n- ${fail.join('\n- ')}`);
}

// ---- 3. the slides ----
const pack = loadPack(resolveStyles()[0]!);
const slide = (s: Slide) => slideHtml(pack, s);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const t = pack.theme;
const FONT_CSS = (slide({ kind: 'statement', title: 'x' }).match(/@font-face\{[^}]*\}/g) ?? []).join('');
const png = (file: string) => `data:image/png;base64,${readFileSync(file).toString('base64')}`;

/** Stops the app's clock (requestAnimationFrame time, performance.now and its CSS animations) so a moment can be held
 * on screen while the voice explains it, then lets it run on from where it stopped. Run in the app's frame. */
const WARP = () => {
  const w = window as unknown as { __warp?: unknown; requestAnimationFrame: typeof requestAnimationFrame };
  if (w.__warp) return;
  const raf = w.requestAnimationFrame.bind(window);
  const realNow = performance.now.bind(performance);
  let off = 0;
  let at: number | null = null;
  w.requestAnimationFrame = (cb: FrameRequestCallback) => raf((ts) => cb((at ?? ts) - off));
  performance.now = () => (at ?? realNow()) - off;
  const warp = {
    hold() {
      if (at !== null) return;
      at = realNow();
      for (const a of document.getAnimations()) a.pause();
      document.documentElement.dataset.held = '1';
    },
    release() {
      if (at === null) return;
      off += realNow() - at;
      at = null;
      for (const a of document.getAnimations()) if (a.playState === 'paused') a.play();
      delete document.documentElement.dataset.held;
    },
    /** Holds `ms` after the boot's finding line appears (the count phase shows it in full for 1.5 s before it fades). */
    armHold(ms: number) {
      const mo = new MutationObserver(() => {
        if (!document.querySelector('.boot__finding')) return;
        mo.disconnect();
        setTimeout(() => warp.hold(), ms);
      });
      mo.observe(document.body, { childList: true, subtree: true });
    },
  };
  w.__warp = warp;
};
type Warp = { hold(): void; release(): void; armHold(ms: number): void };
const warpCall = (app: FrameLocator, fn: 'release' | 'armHold', arg = 0) =>
  app.locator('html').evaluate((_, [fn, arg]) => { const w = (window as unknown as { __warp: Warp }).__warp; if (fn === 'armHold') w.armHold(arg as number); else w.release(); }, [fn, arg] as const);
const installWarp = (app: FrameLocator) => app.locator('html').evaluate(WARP);

/** Real screenshots of the live app for the hook and the title: the boot held on its finding, and the sheet after it. */
async function realShots() {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, colorScheme: 'dark' });
    await p.goto(BASE, { waitUntil: 'load' });
    await p.evaluate(WARP);
    await p.evaluate(() => (window as unknown as { __warp: Warp }).__warp.armHold(450));
    await p.getByRole('button', { name: /Open the 1991 file/ }).click();
    await p.locator('html[data-held="1"]').waitFor(WAIT);
    const box = await p.evaluate(() => {
      const r = ['.boot__stage', '.boot__end'].map((s) => document.querySelector(s)!.getBoundingClientRect());
      const x = Math.min(...r.map((b) => b.left)) - 24, y = Math.min(...r.map((b) => b.top)) - 18;
      return { x, y, width: Math.max(...r.map((b) => b.right)) + 24 - x, height: Math.max(...r.map((b) => b.bottom)) + 18 - y };
    });
    const boot = join(TMP, 'boot.png');
    await p.screenshot({ path: boot, clip: box });
    await p.evaluate(() => (window as unknown as { __warp: Warp }).__warp.release());
    await p.locator('.boot').waitFor({ state: 'hidden', ...WAIT });
    await p.getByRole('note', { name: /./ }).filter({ hasText: 'Stale result' }).waitFor(WAIT);
    await p.waitForTimeout(1800);
    const sheet = join(TMP, 'sheet.png');
    await p.screenshot({ path: sheet });
    return { boot, sheet };
  } finally {
    await b.close();
  }
}
const SHOTS = await realShots();

// the hook: one line over the real boot, held on V44
const HOOK = slide({
  kind: 'statement',
  eyebrow: 'A real NOAA worksheet · Honolulu · 1991',
  title: 'This 1991 number no longer checks out.',
  accent: 'no longer checks out.',
}).replace('</body>', `<style>.block{top:76px;transform:none;left:80px;right:80px}h1{font-size:66px}
.hookshot{position:absolute;left:50%;top:262px;width:920px;margin-left:-460px;border-radius:18px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.08),0 30px 70px rgba(0,0,0,.5);animation:hk-in .9s cubic-bezier(.16,1,.3,1) .35s both}
.hookshot img{display:block;width:100%;animation:hk-zoom 9s ease-out .35s both;transform-origin:72% 30%}
@keyframes hk-in{from{opacity:0;transform:translateY(40px) scale(.96)}to{opacity:1;transform:none}}
@keyframes hk-zoom{from{transform:scale(1)}to{transform:scale(1.07)}}</style><div class="hookshot"><img src="${png(SHOTS.boot)}" alt=""></div></body>`);
const TITLE = slide({
  kind: 'title',
  eyebrow: 'Kiroween 2026 · Resurrection',
  title: 'Lazarus 1-2-3',
  accent: '1-2-3',
  lead: 'Opens old Lotus 1-2-3 files in your browser and checks every formula against the number the file remembers.',
  chips: ['Proof per cell: matched, mismatched, unverifiable', 'A person approves every repair', 'Specs, steering and an agent in Kiro'],
  image: png(SHOTS.sheet),
});
const SEARCH = slide({
  kind: 'statement',
  eyebrow: 'The second finding',
  title: '101 Labor Department budget files. Two totals typed by hand.',
  accent: 'Two totals typed by hand.',
  lead: '6,852 formulas from archived 1997 to 2005 budget files, none mismatched. In one 2002 table, two totals are plain numbers beside @SUM totals.',
});
const HOW = slide({
  kind: 'flow',
  eyebrow: 'How it works',
  title: 'From the bytes to proof, in your browser.',
  lead: 'No model computes, rounds or edits a number. The file never leaves your machine.',
  steps: [
    { title: 'Read the bytes', body: 'WK1, WKS, WK3 and dBase, the reader chosen from the bytes.' },
    { title: 'Rebuild formulas', body: 'Lotus RPN tokens decoded and printed as Excel formulas.' },
    { title: 'Recalculate', body: 'A small deterministic engine, one documented tolerance.' },
    { title: 'Compare', body: 'Matched, mismatched or unverifiable, each with a reason.' },
    { title: 'Prove it', body: 'An XLSX and a provenance report with the SHA-256.' },
  ],
});
const OUTRO = slide({
  eyebrow: 'Try it',
  title: 'Lazarus 1-2-3',
  lead: 'Open source, MIT. Lotus and 1-2-3 are trademarks of IBM; this project is not affiliated.',
  cards: [
    { kicker: 'Live demo', title: 'Open the 1991 file', body: 'No account, no upload, no key. Your file stays in the browser.' },
    { kicker: 'Two real findings', title: 'Stale, and typed', body: 'V44 of a 1991 NOAA file, and two hand-typed totals in a 2002 federal table.' },
    { kicker: 'Built with Kiro', title: '6 of 20 features', body: '20 specs, 6 steering files and the lazarus agent, every run saved.' },
  ],
  links: [`Live: ${SHOWN.replace(/\/$/, '')}`, `Code: ${GITHUB}`],
});

// the Kiro scene: what is in the repo, read now. Left: the .kiro tree (the specs Kiro built marked); right: a terminal
// that steps through the build count, the hard-typed-totals run (prompt, then every tool call scrolling), the agent's
// allowlist, the lotus-oracle MCP run and hook-log.txt. window.step(n, secs) drives it.
function kiroSlide(): string {
  const tree: [string, string, string][] = [
    ['d', '.kiro/', ''],
    ['d', `  specs/  ${SPECS.length}`, 'g1'],
  ];
  const specRows: string[] = [];
  for (let i = 0; i < SPECS.length; i += 2) {
    const cell = (s?: string) => (s ? `<span class="${BUILT.includes(s) ? 'k' : ''}">${esc(s)}${BUILT.includes(s) ? ' ◆' : ''}</span>` : '<span></span>');
    specRows.push(`<div class="t f g1 two">${cell(SPECS[i])}${cell(SPECS[i + 1])}</div>`);
  }
  const rest: [string, string, string][] = [
    ['d', '  steering/', 'g1'], ...ls('steering').map((s): [string, string, string] => ['f', `    ${s}`, 'g1']),
    ['d', '  agents/', 'g4'], ...ls('agents').map((s): [string, string, string] => ['f', `    ${s}`, 'g4']),
    ['d', '  settings/', 'g5'], ...ls('settings').map((s): [string, string, string] => ['f', `    ${s}`, 'g5']),
    ['d', '  hooks/', ''], ...ls('hooks').map((s): [string, string, string] => ['f', `    ${s.replace('.kiro.hook', '')}`, '']),
    ['d', 'docs/kiro-runs/', 'g2'], ['f', `    ${RUNS.length} runs, unedited`, 'g2'],
  ];
  const row = ([kind, name, group]: [string, string, string]) => `<div class="t ${kind} ${group}">${esc(name)}</div>`;
  const treeHtml = tree.map(row).join('') + specRows.join('') + rest.map(row).join('');

  // pane 1: six of twenty
  const built = BUILT.map((s) => `<div class="ok">  ◆ ${esc(s)}</div>`).join('');
  // pane 2 and 3: the typed-totals build
  const run = read(`docs/kiro-runs/${BUILD_RUN}`).split('\n');
  const head = run.slice(0, 4);
  const prompt = run[5] ?? '';
  const tools = run.slice(run.indexOf('----- stderr -----') + 1, run.findIndex((l) => l.startsWith('----- exit code'))).filter((l) => l.trim() && !l.includes('status: Completed'));
  const cls = (l: string) => (l.startsWith('[denied]') || l.includes('Failed: Running') ? 'bad' : /Creating (requirements|design|tasks)\.md/.test(l) ? 'spec' : /Creating .*test/.test(l) ? 'test' : l.includes('Running: bun') ? 'ok' : '');
  // pane 4: the agent's allowlist
  const json = [
    `{`,
    `  "name": "${AGENT.name}",`,
    `  "tools": [${AGENT.tools.map((x) => `"${esc(x)}"`).join(', ')}],`,
    `  "execute_bash": { "allowedCommands": [`,
    ...ALLOWED.map((c, i) => `<b class="ok">    "${esc(c.replace(/\\\\/g, '\\'))}"${i < ALLOWED.length - 1 ? ',' : ''}</b>`),
    `  ] },`,
    `  "fs_write": { "deniedPaths": [${AGENT.toolsSettings.fs_write.deniedPaths.slice(0, 4).map((p) => `"${esc(p)}"`).join(', ')}, ...] }`,
    `}`,
  ].join('\n');
  const denied = tools.filter((l) => l.startsWith('[tool] status: Failed: Running') && !l.includes('/home/')).map((l) => l.replace('[tool] status: Failed: Running: ', '')).slice(0, 2);
  // pane 5: the lotus-oracle MCP run
  const mcp = read(`docs/kiro-runs/${MCP_RUN}`).split('\n');
  const mcpCalls = mcp.filter((l) => l.startsWith('[tool] Running: @lotus-oracle'));
  const mcpQuote = mcp.filter((l) => /Stored value|Recalculated value|matched 7, mismatched 1/.test(l)).map((l) => l.replace(/\*\*/g, ''));
  // pane 6: the hooks and their log
  const post = HOOK_LOG.filter((l) => / postToolUse fs_write /.test(l)).length;
  const stops = HOOK_LOG.filter((l) => / stop /.test(l)).length;
  const hookCfg = AGENT.hooks.postToolUse!.find((h) => h.matcher === 'fs_write')!.command;
  const tail = HOOK_LOG.slice(-9);
  return `<!doctype html><html><head><meta charset="utf-8"><style>${FONT_CSS}
*{box-sizing:border-box}
html,body{margin:0;width:1280px;height:720px;overflow:hidden;background:radial-gradient(800px 560px at 88% 8%,${t.accent}44,transparent 62%),#181512;color:#F6F2EB;font:16px/1.4 ${t.sansFont}}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
.ribbon{position:absolute;top:28px;left:36px;background:#F6F2EB;color:#181512;font:700 12px/1 ${t.sansFont};letter-spacing:.16em;text-transform:uppercase;padding:8px 12px;border-radius:999px;animation:pop .4s cubic-bezier(.16,1,.3,1) both}
h1{position:absolute;left:36px;top:62px;margin:0;font:400 46px/1 ${t.displayFont};animation:pop .6s cubic-bezier(.16,1,.3,1) .1s both}
h1 em{color:#E8875F}
.tree{position:absolute;left:36px;top:132px;width:392px;height:564px;padding:12px 14px;border-radius:16px;background:#221E1A;box-shadow:0 0 0 1px rgba(255,255,255,.06);font:500 12px/16.4px ${t.monoFont};animation:pop .5s cubic-bezier(.16,1,.3,1) .2s both}
.tree .t{white-space:pre;color:#8F867B;transition:color .4s,background .4s;border-radius:4px}
.tree .two{display:grid;grid-template-columns:1fr 1fr;padding-left:4ch}
.tree .two span{overflow:hidden;text-overflow:ellipsis}
.tree .d{color:#C9BFB3;font-weight:700}
.tree .k{color:#B9AC9C}
body[data-step="1"] .tree .g1,body[data-step="2"] .tree .g2,body[data-step="3"] .tree .g2,body[data-step="4"] .tree .g4,body[data-step="5"] .tree .g5,body[data-step="6"] .tree .g4,body[data-step="6"] .tree .g2{color:#F6F2EB;background:rgba(232,135,95,.16)}
body[data-step="1"] .tree .k{color:#7FD1A8;font-weight:700}
.term{position:absolute;left:446px;top:132px;right:36px;height:564px;border-radius:16px;overflow:hidden;background:#0F0D0B;box-shadow:0 0 0 1px rgba(255,255,255,.08),0 30px 60px rgba(0,0,0,.45);animation:pop .5s cubic-bezier(.16,1,.3,1) .3s both}
.bar{height:38px;display:flex;align-items:center;gap:8px;padding:0 14px;background:#1C1916;border-bottom:1px solid #2A2520;font:600 13px/1 ${t.monoFont};color:#A89F94}
.bar i{width:11px;height:11px;border-radius:50%}
.bar span{margin-left:10px}
.pane{position:absolute;left:0;right:0;top:38px;bottom:0;padding:16px 20px;font:500 14px/20px ${t.monoFont};white-space:pre-wrap;word-break:break-word;opacity:0;transition:opacity .2s;color:#C9BFB3}
body[data-step="1"] .p1,body[data-step="2"] .p2,body[data-step="3"] .p3,body[data-step="4"] .p4,body[data-step="5"] .p5,body[data-step="6"] .p6{opacity:1;transition:opacity .3s .2s}
.big{font:400 44px/1.05 ${t.displayFont};color:#F6F2EB;margin:6px 0 16px;white-space:normal}
.big em{color:#7FD1A8;font-style:italic}
.dim{color:#8F867B}
.h{color:#E8C48F}
.q{margin-top:14px;color:#F6F2EB;font-size:15px;line-height:22px}
.p3{overflow:hidden}.p3 .scroll{will-change:transform}
.p3 div,.p6 .log div{white-space:pre;overflow:hidden;text-overflow:ellipsis;color:#9C9388}
.ok{color:#7FD1A8!important;font-weight:700}.bad{color:#FF8A6B!important;font-weight:700}.spec{color:#E8C48F!important;font-weight:700}.test{color:#9DB8FF!important;font-weight:700}
.p4 pre,.p6 pre{margin:0;font:inherit;color:#C9BFB3;white-space:pre-wrap}
.p4 pre{font-size:13px;line-height:18.5px}
.deny{position:absolute;right:20px;bottom:18px;width:400px;padding:12px 14px;border-radius:12px;background:rgba(255,138,107,.08);box-shadow:0 0 0 1px rgba(255,138,107,.3);font-size:12px;line-height:17px}
.deny p,.lab2{margin:0 0 8px;color:#C9BFB3;font:700 11px/1 ${t.sansFont};letter-spacing:.12em;text-transform:uppercase}
.deny div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px}
.p2,.p5,.p6{padding-top:44px!important}
.lab{position:absolute;right:20px;top:12px;background:rgba(232,135,95,.16);color:#F3B89F;font:700 11px/1 ${t.sansFont};letter-spacing:.12em;text-transform:uppercase;padding:7px 10px;border-radius:999px;z-index:2}
.box{margin-top:12px;padding:12px 14px;border-radius:12px;background:#171411;box-shadow:0 0 0 1px rgba(255,255,255,.06)}
.count{margin-top:12px;font:700 15px/1.4 ${t.sansFont};color:#F6F2EB}
.count b{color:#7FD1A8}
</style></head><body data-step="1">
<div class="ribbon">Built with Kiro</div>
<h1>Specs, an agent, an <em>MCP server</em> and hooks.</h1>
<div class="tree">${treeHtml}</div>
<div class="term"><div class="bar"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><span id="file">.kiro/specs</span></div>
<div class="pane p1"><div class="lab">who built what</div><div class="big">Kiro built <em>${BUILT.length} of the ${SPECS.length}</em> features end to end.</div><div class="dim">Spec, failing tests, code and checks, one unedited transcript each (docs/kiro-runs/kiro-builds-*.txt):</div>${built}<div class="q dim">Claude Code built the other ${SPECS.length - BUILT.length}, against Kiro's specs. Kiro wrote every spec and the steering.</div></div>
<div class="pane p2"><div class="lab">a short prompt</div>${head.map((l) => `<div class="h">${esc(l)}</div>`).join('')}<div class="q"><b>prompt:</b>\n${esc(prompt)}</div></div>
<div class="pane p3"><div class="lab">stderr: every tool call</div><div class="scroll">${tools.map((l) => `<div class="${cls(l)}">${esc(l)}</div>`).join('')}</div></div>
<div class="pane p4"><div class="lab">the custom agent</div><pre>${json}</pre><div class="deny"><p>Refused in ${BUILD_RUN}</p>${denied.map((l) => `<div class="bad">${esc(l)}</div>`).join('')}</div></div>
<div class="pane p5"><div class="lab">lotus-oracle MCP</div><div class="h">${esc(mcp[3] ?? '')}</div><div class="q dim">${esc((mcp[5] ?? '').slice(0, 260))}…</div><div class="box"><div class="lab2">stderr</div>${mcpCalls.map((l) => `<div class="ok">${esc(l)}</div>`).join('')}</div><div class="box"><div class="lab2">stdout: the numbers come from the tool</div>${mcpQuote.map((l) => `<div>${esc(l)}</div>`).join('')}</div></div>
<div class="pane p6"><div class="lab">agent hooks</div><div class="lab2">.kiro/agents/lazarus.json, postToolUse on fs_write</div><pre class="h">${esc(hookCfg)}</pre><div class="box log"><div class="lab2">docs/kiro-runs/hook-log.txt</div>${tail.map((l) => `<div class="${/ stop /.test(l) ? 'spec' : ''}">${esc(l)}</div>`).join('')}</div><div class="count"><b>${post}</b> postToolUse lines, one per file write · <b>${stops}</b> stop lines, one per run</div></div>
</div>
<script>
const FILES = { 1: '.kiro/specs (◆ built by Kiro)', 2: 'docs/kiro-runs/${BUILD_RUN}', 3: 'docs/kiro-runs/${BUILD_RUN}', 4: '.kiro/agents/lazarus.json', 5: 'docs/kiro-runs/${MCP_RUN}', 6: 'docs/kiro-runs/hook-log.txt' };
window.step = (n, secs) => {
  document.body.dataset.step = String(n);
  document.getElementById('file').textContent = FILES[n];
  if (n === 3) {
    const s = document.querySelector('.p3 .scroll'), box = document.querySelector('.p3');
    const far = s.scrollHeight - box.clientHeight + 32;
    s.style.transition = 'transform ' + secs + 's cubic-bezier(.45,0,.55,1)';
    requestAnimationFrame(() => { s.style.transform = 'translateY(' + (-far) + 'px)'; });
  }
};
</script></body></html>`;
}
const KIRO = kiroSlide();

// --slides: a still of each slide (the Kiro one at each step) in out/slides, to check the layout without filming
if (process.argv.includes('--slides')) {
  const dir = join(OUT, 'slides');
  mkdirSync(dir, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  for (const [n, html] of Object.entries({ HOOK, TITLE, SEARCH, HOW, OUTRO, KIRO })) {
    await p.setContent(html, { waitUntil: 'load' });
    await p.waitForTimeout(4500);
    await p.screenshot({ path: join(dir, `${n}.png`) });
    if (n === 'KIRO') {
      for (const step of [2, 3, 4, 5, 6]) {
        await p.evaluate(([n]) => (window as unknown as { step: (n: number, s: number) => void }).step(n!, 1.5), [step]);
        await p.waitForTimeout(step === 3 ? 700 : 900);
        await p.screenshot({ path: join(dir, `KIRO-${step}.png`) });
        if (step === 3) { await p.waitForTimeout(1500); await p.screenshot({ path: join(dir, 'KIRO-3b.png') }); }
      }
    }
  }
  await b.close();
  console.log(`slides: ${dir}`);
  process.exit(0);
}

// ---- 4. the voice: Chris's American clone (speak.py), one model load for every missing line, cached by text ----
async function speakAll(): Promise<Record<Key, Clip>> {
  mkdirSync(VOICE_DIR, { recursive: true });
  const jobs = (Object.keys(LINES) as Key[]).map((key) => {
    const text = LINES[key].say;
    const hash = createHash('sha1').update(`american|sentence|seam2|${text}`).digest('hex').slice(0, 16);
    return { key, text, out: join(VOICE_DIR, `${key}-${hash}.wav`) };
  });
  const missing = jobs.filter((j) => !existsSync(j.out));
  if (missing.length) {
    if (!existsSync(SPEAK_SCRIPT)) throw new Error(`the voice clone is not at ${SPEAK_SCRIPT} (set SPEAK_SCRIPT)`);
    console.log(`voice clone: ${missing.length} line(s) to speak`);
    const list = join(TMP, 'lines.json');
    writeFileSync(list, JSON.stringify(missing.map(({ text, out }) => ({ text, out }))));
    const p = spawnSync(SPEAK, [SPEAK_SCRIPT, '--profile', 'american', '--chunk', 'sentence', '--batch', list], { stdio: 'inherit' });
    if (p.status !== 0) throw new Error('the American voice clone (speak.py) failed');
  }
  const clips = {} as Record<Key, Clip>;
  const log: string[] = [];
  for (const job of jobs) {
    if (!existsSync(job.out)) throw new Error(`speak.py wrote no ${job.out}`);
    // paced a little brisker, rumble cut, and levelled so no line jumps out or sinks under the music
    const ready = join(TMP, `${job.key}-voice.wav`);
    const pace = 'highpass=f=70,atempo=1.1';
    const gain = (VOICE_LUFS - lufs(job.out, pace)).toFixed(2);
    const done = sh(['ffmpeg', '-y', '-v', 'error', '-i', job.out, '-af', `${pace},volume=${gain}dB,aresample=48000`, '-c:a', 'pcm_f32le', ready]);
    if (done.exitCode) throw new Error(`could not level ${job.key}: ${done.stderr.toString()}`);
    clips[job.key] = { file: ready, ms: durationMs(ready) };
    log.push(`[${job.key}] ${(clips[job.key].ms / 1000).toFixed(1)} s  ${gain} dB  speak.py --profile american -> ${job.out}\n  "${job.text}"`);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, 'demo-narration.txt'), `${log.join('\n\n')}\n`);
  return clips;
}
const N = await speakAll();
console.log(`narration: ${(Object.values(N).reduce((s, c) => s + c.ms, 0) / 1000).toFixed(1)} s of voice (see out/demo-narration.txt)`);
if (process.argv.includes('--voice-only')) process.exit(0);

// ---- 5. filming, on the 1920x1080 stage: the live site runs in the browser window's iframe ----
const clips: { file: string; at: number }[] = [];
const cuts: { from: number; to: number }[] = [];
const REC = join(TMP, 'rec');
mkdirSync(REC, { recursive: true });
let endMs = 0;
let t0 = 0;
let frames: Frame[] = [];
let browser: Browser | undefined;
try {
  browser = await chromium.launch();
  // a fresh context: a fresh profile with empty localStorage, so the floppy boot is not switched off
  const page: Page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
  // the stage is served at a made-up path of the site itself, so the app framed in it is same-origin with it and runs
  // with its own storage, as it does for a visitor
  const stageUrl = `${BASE}__demo-stage.html`;
  await page.route(stageUrl, (r) => r.fulfill({ contentType: 'text/html', body: stageHtml(pack, { url: SHOWN.replace(/\/$/, '') }) }));
  await page.goto(stageUrl, { waitUntil: 'load' });
  const app = page.frameLocator('#app');
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  const stage = (fn: string, ...args: unknown[]) =>
    page.evaluate(({ fn, args }) => (window as unknown as { stage: Record<string, (...a: unknown[]) => unknown> }).stage[fn]!(...args), { fn, args });
  // the video opens on the hook itself: the first slide is put up without its fade, and filming starts once it is on
  const slideFade = (on: boolean) => page.locator('#slide').evaluate((f: HTMLElement, on) => { f.style.transition = on ? '' : 'none'; }, on);
  await slideFade(false);
  await stage('slide', HOOK);
  const stopRec = await startScreencast(page, REC);
  // the screencast's first frame can predate the slide's first paint: the video starts a moment later, on the slide
  await sleep(300);
  t0 = Date.now();
  await slideFade(true);
  const now = () => Date.now() - t0;
  let onSlide = true;
  /** Plays a line. Each step runs at its share of the line (0..1); the line always plays out in full. */
  async function narrate(key: Key, steps: [number, () => Promise<unknown>][] = [], tail = 300) {
    const c = N[key];
    const line = LINES[key] as { cap?: string; step?: string };
    const at = now();
    clips.push({ file: c.file, at });
    if (!onSlide && line.cap) await stage('caption', line.cap, line.step ?? '');
    for (const [share, fn] of steps) {
      await sleep(Math.max(0, at + c.ms * share - now()));
      await fn();
    }
    await sleep(Math.max(0, c.ms - (now() - at)) + tail);
  }
  /** A wait on the network with no voice playing: everything but `keep` ms of it is cut from the video. */
  async function waitCut<T>(fn: () => Promise<T>, keep = 1000): Promise<T> {
    const a = now();
    const r = await fn();
    const b = now();
    if (b - a > keep + 600) cuts.push({ from: a + keep / 2, to: b - keep / 2 });
    return r;
  }
  async function show(html: string) {
    if (!onSlide) {
      onSlide = true;
      await stage('slide', html);
      return;
    }
    // slide to slide: the stage would reload its one slide frame, which shows the empty backdrop until the next slide
    // loads; instead the next slide loads in a second frame on top and fades in over the one on screen
    await page.evaluate((html) => new Promise<void>((done) => {
      const old = document.getElementById('slide')!;
      const next = document.createElement('iframe');
      next.id = 'slide';
      old.after(next);
      next.onload = () => next.contentDocument!.fonts.ready.then(() => {
        next.classList.add('on');
        setTimeout(() => { old.remove(); }, 700);
        done();
      });
      next.srcdoc = html;
    }), html);
  }
  /** Points the browser window at a page of the site (behind a slide or in view). */
  async function openApp(path: string) {
    await page.locator('#app').evaluate((f: HTMLIFrameElement, u) => { f.src = u; }, BASE + path);
    await stage('url', (SHOWN + path).replace(/\/$/, ''));
  }
  async function enterApp() { // the window rises in while the next line starts
    onSlide = false;
    await stage('unslide');
  }
  /** Zooms the window onto one element or several (the box around their on-screen parts); null goes back to the whole window. */
  async function focus(loc: Locator | Locator[] | null, max = 2) {
    let r: { x: number; y: number; w: number; h: number } | null = null;
    if (loc) {
      const boxes = await Promise.all((Array.isArray(loc) ? loc : [loc]).map((l) => l.evaluate((el) => {
        const b = el.getBoundingClientRect();
        return { l: Math.max(0, b.left), t: Math.max(0, b.top), r: Math.min(innerWidth, b.right), b: Math.min(innerHeight, b.bottom) };
      })));
      const x = Math.min(...boxes.map((b) => b.l)), y = Math.min(...boxes.map((b) => b.t));
      r = { x, y, w: Math.max(...boxes.map((b) => b.r)) - x, h: Math.max(...boxes.map((b) => b.b)) - y };
    }
    await stage('focus', r, max);
    await sleep(ZOOM_MS);
  }
  async function pointAt(loc: Locator) {
    const b = await loc.boundingBox();
    if (!b) throw new Error('the cursor cannot point at an element that is not on screen');
    await stage('cursor', b.x + b.width / 2, b.y + b.height / 2);
    await sleep(850);
  }
  async function clickOn(loc: Locator) {
    await pointAt(loc);
    await stage('click');
    await loc.click();
  }
  const scrollTo = async (loc: Locator, block: ScrollLogicalPosition = 'start') => {
    await loc.evaluate((el, block) => el.scrollIntoView({ behavior: 'smooth', block }), block);
    await sleep(800);
  };
  const h1 = (name: string) => app.getByRole('heading', { level: 1, name });
  const cell = (address: string) => app.getByRole('grid').locator(`[role="gridcell"][aria-label^="${address},"]`);
  const at = (col: number, row: number) => app.getByRole('grid').locator(`[role="gridcell"][data-col="${col}"][data-row="${row}"]`);
  const expectText = async (loc: Locator, text: string | RegExp) => {
    await loc.filter({ hasText: text }).first().waitFor(WAIT).catch(() => { throw new Error(`the app no longer shows ${text} where the narration says it does`); });
  };

  // -- the hook, then the title; the home page loads behind them --
  await narrate('hook', [], 500);
  await show(TITLE);
  const behind = sleep(800).then(() => openApp(''));
  await narrate('title', [], 400);
  await behind;
  const open = app.getByRole('button', { name: /Open the 1991 file/ });
  await open.waitFor(WAIT);
  await h1("This 1991 file remembers a number its own inputs can't produce.").waitFor(WAIT);

  // -- the 1991 file boots; the finding is held while the voice explains it --
  await enterApp();
  await sleep(600);
  const boot = app.getByRole('dialog', { name: 'Raising m21tab.wk3' });
  await narrate('boot', [
    [0.12, () => focus(open.locator('..'), 1.6)],
    [shareOf('boot', 'I open it'), async () => {
      // a fresh profile, so this is already empty; the one setting that would skip the boot is cleared to be sure
      await app.locator('html').evaluate(() => localStorage.removeItem('lazarus:floppy-boot'));
      await installWarp(app);
      await warpCall(app, 'armHold', 450);
      await clickOn(open);
      await stage('url', `${SHOWN}?sample=noaa`);
      await waitCut(() => boot.waitFor(WAIT));
      await focus(null);
    }],
  ], 0);
  await app.locator('html[data-held="1"]').waitFor(WAIT);
  await expectText(boot.locator('.boot__count'), '7 of 8 formulas matched, 1 mismatched');
  await expectText(boot.locator('.boot__finding'), "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.");
  await expectText(boot.locator('.boot__cell.is-mismatched'), '0.01228');
  await narrate('held', [
    [0.0, () => focus(boot.locator('.boot__screen'), 1.9)],
    [shareOf('held', 'so its stored'), () => focus([boot.locator('.boot__screen'), boot.locator('.boot__finding')], 1.8)],
  ], 200);
  await warpCall(app, 'release');
  await boot.waitFor({ state: 'hidden', ...WAIT });
  await focus(null);

  // -- the sheet with its banner, the proposed repair, Approve --
  const banner = app.getByRole('note').filter({ hasText: 'Stale result: it no longer checks out' });
  const drawer = app.getByRole('complementary', { name: 'Cell V44' });
  const repair = drawer.locator('.repair');
  const approve = repair.getByRole('button', { name: 'Approve repair' });
  await banner.waitFor(WAIT);
  await expectText(drawer.locator('.drawer__cause'), 'the file no longer holds C44');
  await expectText(repair, 'Restore C44 = 14.331');
  await expectText(repair, 'C44 = L44 / V44');
  await narrate('repair', [
    [0.0, () => focus(banner, 1.8)],
    [shareOf('repair', 'The drawer works'), async () => {
      await scrollTo(repair, 'center');
      await focus(repair, 1.9);
    }],
    [shareOf('repair', 'so a person decides'), async () => {
      // the whole width at 1.5x: the drawer's Approve, the totals and row 44 all in view for what happens next
      await focus([app.getByRole('region', { name: 'Totals' }), approve, at(2, 43)], 1.5);
      await pointAt(approve);
    }],
    [shareOf('repair', 'I approve it') + 0.02, async () => {
      await stage('click');
      await approve.click();
    }],
  ], 100);
  const v44 = cell('V44');
  const c44 = at(2, 43);
  await narrate('approved', [
    [0.0, async () => {
      await app.locator('.tile__after').filter({ hasText: '100.0% after repair' }).waitFor(WAIT);
      await v44.and(app.locator('[aria-label$="Repaired"]')).waitFor(WAIT);
      await c44.and(app.locator('.cell--restored')).filter({ hasText: '14.331' }).waitFor(WAIT);
    }],
    [shareOf('approved', 'C forty-four comes back'), () => focus([c44, v44], 1.8)],
    [shareOf('approved', 'The file as found'), () => focus(app.getByRole('region', { name: 'Totals' }), 1.9)],
  ]);

  // -- the Report tab --
  await page.keyboard.press('Escape');
  await focus(null);
  const reportTab = app.getByRole('tablist', { name: 'Steps' }).getByRole('tab', { name: 'Report' });
  const section = (name: string) => app.locator('section.report__section').filter({ has: app.getByRole('heading', { level: 2, name, exact: true }) });
  await narrate('report', [
    [0.0, async () => {
      await clickOn(reportTab);
      await h1('Report').waitFor(WAIT);
      await sleep(400);
    }],
    [shareOf('report', "the file's hash"), async () => {
      await expectText(section('File'), 'SHA-256');
      await focus(section('File'), 1.8);
    }],
    [shareOf('report', 'and my decision'), async () => {
      const repairs = section('Repairs');
      await expectText(repairs, 'Approved by you');
      await focus(null);
      await scrollTo(repairs, 'center');
      await focus(repairs, 1.8);
    }],
  ], 500);

  // -- the second finding: two totals typed by hand; the 2002 table loads behind the slide --
  await show(SEARCH);
  const behind2 = sleep(800).then(() => openApp('?sample=allotments'));
  await narrate('search', [], 400);
  await behind2;
  await h1('02DW.WK1').waitFor(WAIT);
  await app.locator('.boot').waitFor({ state: 'hidden', ...WAIT });
  const note = app.getByRole('note', { name: /Typed totals/ });
  await expectText(note, '2 typed numbers sit where the cells beside them are @SUM totals.');
  await expectText(note, 'C64 holds 1,272,032,000');
  await expectText(note, 'Agrees today');
  await expectText(app.locator('.tile--headline .tile__value'), '100.0%');
  const c64 = at(2, 63);
  const d64 = at(3, 63);
  await enterApp();
  await narrate('allot', [
    [0.08, () => focus(app.getByRole('region', { name: 'Totals' }), 1.7)],
    [shareOf('allot', 'two totals were typed'), async () => {
      await focus(null);
      await scrollTo(c64, 'center');
      await c64.and(app.locator('.cell--typed-total')).waitFor(WAIT);
      await focus([c64, d64], 2);
    }],
    [shareOf('allot', 'They still agree'), async () => {
      await focus(null);
      await scrollTo(note, 'center');
      await focus(note, 1.8);
    }],
  ], 600);

  // -- how it works; the macro sample loads behind --
  await show(HOW);
  const behind3 = sleep(800).then(() => openApp('?sample=macros'));
  await narrate('how', [], 400);
  await behind3;
  await h1('Macros').waitFor(WAIT);
  const pr = app.getByRole('listbox', { name: 'Macros and unknown codes' }).getByRole('option').filter({ hasText: '\\P' });
  await pr.waitFor(WAIT);
  await enterApp();
  const detail = app.locator('.macro-detail');
  await narrate('macros', [
    [0.1, async () => {
      await clickOn(pr);
      await expectText(detail.locator('.macro-detail__title'), '\\P');
      await expectText(detail.locator('.macro-step__label'), 'Print > Printer > Range');
    }],
    [shareOf('macros', 'Slash P P R'), () => focus(detail.locator('.macro-step').first().locator('..'), 1.9)],
    [shareOf('macros', 'from the original'), async () => {
      const source = detail.getByText(/Menu names from the Lotus 1-2-3 Release 1A manual/);
      await source.waitFor(WAIT);
      await focus([detail.locator('.macro-step').first(), source], 1.8);
    }],
  ], 500);

  // -- Kiro, then the outro --
  await show(KIRO);
  const blank = sleep(800).then(() => page.locator('#app').evaluate((f: HTMLIFrameElement) => { f.src = 'about:blank'; }));
  const kiroStep = (n: number, secs = 0) => page.frameLocator('#slide').locator('body').evaluate((_, [n, secs]) => (window as unknown as { step: (n: number, s: number) => void }).step(n!, secs!), [n, secs]);
  const runAt = shareOf('kiro', 'It wrote its own spec');
  const agentAt = shareOf('kiro', 'Its custom agent');
  await narrate('kiro', [
    [shareOf('kiro', 'For typed totals'), () => kiroStep(2)],
    [runAt, () => kiroStep(3, (N.kiro.ms * (agentAt - runAt)) / 1000 - 0.6)],
    [agentAt, () => kiroStep(4)],
    [shareOf('kiro', 'It checks real files'), () => kiroStep(5)],
    [shareOf('kiro', 'and its hooks'), () => kiroStep(6)],
  ], 700);
  await blank;
  await show(OUTRO);
  await narrate('outro');
  await sleep(1200);

  if (errors.length) console.log(`the page logged errors while filming (check the shot):\n${errors.join('\n')}`);
  endMs = now();
  frames = await stopRec();
  console.log(`${frames.length} frames`);
} finally {
  await browser?.close().catch(() => undefined);
}

// ---- 6. what filming leaves for the edit (out/stems): the whole take, the cut spans, every line and where it starts ----
// the cut spans on whole frames, so the picture Concat cuts and the voice laid here agree to the frame
const cutSecs = cuts.map((c) => ({ from: Math.round((c.from / 1000) * 30) / 30, to: Math.round((c.to / 1000) * 30) / 30 }));
const cutBefore = (sec: number) => cutSecs.filter((c) => c.to <= sec).reduce((s, c) => s + (c.to - c.from), 0);
for (const c of clips) if (cutSecs.some((k) => c.at / 1000 > k.from && c.at / 1000 < k.to)) throw new Error('a voice line starts inside a cut');
rmSync(STEMS, { recursive: true, force: true });
mkdirSync(join(STEMS, 'voice'), { recursive: true });
const list = join(TMP, 'frames.txt');
const taken = writeConcat(frames, { t0, endMs, fps: 30, file: list });
const pic = sh(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'fps=30,scale=1920:1080:out_range=tv,format=yuv420p',
  '-t', taken.toFixed(3), '-an', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-g', '30', join(STEMS, 'capture.mp4')], true);
if (pic.exitCode) throw new Error('ffmpeg could not encode the capture');
const keys = Object.keys(LINES) as Key[];
const lines = clips.map((c, i) => {
  const line = keys.find((k) => N[k].file === c.file) ?? `line${i}`;
  const file = join('voice', `${String(i + 1).padStart(2, '0')}-${line}.wav`);
  copyFileSync(c.file, join(STEMS, file));
  return { line, file, at: Math.round((c.at / 1000 - cutBefore(c.at / 1000)) * 1000) / 1000 };
});
const seconds = taken - cutBefore(Infinity);
const lay = lines.map((l, i) => `[${i}:a]adelay=${Math.round(l.at * 1000)}|${Math.round(l.at * 1000)},aformat=channel_layouts=stereo[a${i}]`).join(';')
  + `;${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0[v]`;
const vo = sh(['ffmpeg', '-y', '-v', 'error', ...lines.flatMap((l) => ['-i', join(STEMS, l.file)]), '-filter_complex', lay, '-map', '[v]',
  '-t', seconds.toFixed(3), '-ar', '48000', '-c:a', 'pcm_f32le', join(STEMS, 'voice.wav')], true);
if (vo.exitCode) throw new Error('ffmpeg could not lay the voice track');
writeFileSync(join(STEMS, 'edit.json'), `${JSON.stringify({ seconds, cuts: cutSecs, lines } satisfies Edit, null, 2)}\n`);
console.log(`take ${taken.toFixed(1)} s; ${cutSecs.length} network wait(s) to cut, ${cutBefore(Infinity).toFixed(1)} s; the edit is ${seconds.toFixed(1)} s`);
await finish();
