// Thumbnail and gallery compositions for Devpost, YouTube and the README, rendered by
// scripts/thumbnails.ts with Playwright. Each view is one frame: ?v=thumb, ?v=youtube or ?v=01 to 07.
// The pictures inside are real screenshots of the app (thumbnail/public/shots/, taken by the same
// script); the disk and drive are the app's own art (src/ui/components/FloppyDrive.tsx).
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { FloppyDrive } from "../src/ui/components/FloppyDrive.tsx";
import mcpRun from "../docs/kiro-runs/mcp-lotus-oracle.txt?raw";
import buildRun from "../docs/kiro-runs/kiro-builds-text-results.txt?raw";
import "../src/ui/tokens.css";
import "../src/ui/styles/app.css";
import "./thumb.css";

const view = new URLSearchParams(location.search).get("v") ?? "thumb";

/** Kiro's answer as a reader sees it rendered: markdown marks dropped, the words and numbers untouched. */
const plain = (md: string) => md.replace(/\*\*/g, "").replace(/`/g, "").trim();

function Window({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <figure className={`win ${className}`}>
      <div className="win__bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>chrisbuildsonline.github.io/lazarus-1-2-3</span>
      </div>
      <img src={src} alt={alt} />
    </figure>
  );
}

function Floor() {
  return (
    <div className="floor" aria-hidden="true">
      <div className="floor__plane" />
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand__mark" aria-hidden="true" />
      Lazarus 1-2-3
    </div>
  );
}

/**
 * The focal image: three rows of the real 1991 file (m21tab.wk3, values as its screen showed them),
 * with V44 lifted out of the grid. Its red ghost (what the file remembers but cannot prove) stays
 * below; the green cell rising above it is V44 repaired, in a column of light.
 */
const ROWS: [string, [string, string][]][] = [
  ["44", [["0.08148", "ok"], ["0", "num"], ["", "focal"]]],
  ["45", [["0.29257", "ok"], ["0.341", "ok"], ["0.04492", "ok"]]],
  ["46", [["0.29268", "ok"], ["0.35", "ok"], ["0.04085", "ok"]]],
];

function Focal() {
  return (
    <div className="focal" aria-hidden="true">
      <div className="focal__grid">
        <span className="focal__corner" />
        {["T", "U", "V"].map((c) => (
          <span key={c} className="focal__col">
            {c}
          </span>
        ))}
        {ROWS.map(([row, cells]) => [
          <span key={`r${row}`} className="focal__row">
            {row}
          </span>,
          ...cells.map(([v, k], i) => (
            <span key={`${row}-${i}`} className={`focal__cell focal__cell--${k}`}>
              {v}
            </span>
          )),
        ])}
      </div>
      <div className="focal__beam" />
      <div className="focal__ghost">
        <span className="focal__tag">V44</span>
        <span className="focal__value">ERR</span>
      </div>
      <div className="focal__risen">
        <span className="focal__tag">V44 · repaired</span>
        <span className="focal__value">0.0122810690</span>
      </div>
    </div>
  );
}

function Thumb({ wide }: { wide?: boolean }) {
  return (
    <main className={wide ? "frame frame--youtube" : "frame frame--thumb"}>
      <Floor />
      <header className="thumb__copy">
        <p className="eyebrow">Kiroween 2026 · Resurrection</p>
        <h1 className="thumb__title">Lazarus 1-2-3</h1>
        <p className="thumb__line">Dead files. Living proof.</p>
      </header>
      <div className="thumb__drive">
        <FloppyDrive label="M21TAB.WK3" />
      </div>
      <Focal />
    </main>
  );
}

function Card({ n, title, line, children }: { n: string; title: string; line: string; children: ReactNode }) {
  return (
    <main className="frame frame--card">
      <Floor />
      <header className="card__head">
        <Brand />
        <span className="card__n">{n}</span>
      </header>
      <h1 className="card__title">{title}</h1>
      <p className="card__line">{line}</p>
      <div className="card__body">{children}</div>
    </main>
  );
}

const CARDS: Record<string, () => ReactNode> = {
  "01": () => (
    <Card n="01" title="The 1991 file boots, and one cell won't" line="The stored cells come up on a text screen and every formula rises, re-derived. Seven turn green. V44 turns red: its own inputs can't produce the number it remembers.">
      <Window src="/shots/boot-rise.png" alt="The floppy boot of m21tab.wk3" />
    </Card>
  ),
  "02": () => (
    <Card n="02" title="160 of 160, proven" line="Each formula is recalculated by the app's own engine and checked against the number the 1980s file remembers.">
      <Window src="/shots/proof.png" alt="KSBASE.WK1, 100.0% verified" />
    </Card>
  ),
  "03": () => (
    <Card n="03" title="A real mismatch, explained" line="NOAA, 1991: V44 divides by C44, but the file no longer holds C44. Shown red, with the reason.">
      <Window src="/shots/mismatch.png" alt="V44 mismatched, with its cause" />
    </Card>
  ),
  "04": () => (
    <Card n="04" title="Approve the fix, see it pay off" line="The one value that explains V44, worked out by undoing its arithmetic and checked. You approve: V44 turns green as Repaired, 87.5% becomes 100% after repair, all of it logged.">
      <Window src="/shots/repair.png" alt="The proposed repair, approved" />
    </Card>
  ),
  "05": () => (
    <Card n="05" title="A 1990s federal budget, proven" line="The U.S. Labor Department's job-training budget, FY 1984 to 1999: Job Corps, summer jobs, disaster training. 246 @SUM totals, every one re-derived.">
      <Window src="/shots/budget.png" alt="The jobs budget on the text screen, its totals green" />
    </Card>
  ),
  "06": () => (
    <Card n="06" title="Leave with proof" line="An XLSX with the values the file remembered, and a provenance report: SHA-256, every status and reason, your decisions.">
      <Window src="/shots/report.png" alt="The provenance report" />
    </Card>
  ),
  "07": () => (
    <Card n="07" title="Kiro, on the real files" line="Kiro specced every feature, built the text-results reader end to end, and checks files through our own MCP server instead of guessing.">
      <div className="card__stack">
      <figure className="win term">
        <div className="win__bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>kiro-cli chat --agent lazarus</span>
        </div>
        <pre className="term__tools">{mcpRun.split("----- stderr -----")[1]!.split("-----")[0]!.trim().split("\n").slice(0, 4).join("\n")}</pre>
        <pre>{plain(mcpRun.slice(mcpRun.indexOf("The mismatched cell is V44"), mcpRun.indexOf("The diagnostics are")))}</pre>
      </figure>
      <figure className="win term term--second">
        <div className="win__bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>kiro-cli chat: spec and build text-results</span>
        </div>
        <pre>{buildRun.split("\n").filter((l) => /^\| (Before|After) \|/.test(l)).join("\n")}</pre>
      </figure>
      </div>
    </Card>
  ),
};

const root = createRoot(document.getElementById("root")!);
root.render(view === "thumb" ? <Thumb /> : view === "youtube" ? <Thumb wide /> : (CARDS[view] ?? CARDS["01"]!)());
