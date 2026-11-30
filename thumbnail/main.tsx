// Thumbnail and gallery compositions for Devpost, YouTube and the README, rendered by
// scripts/thumbnails.ts with Playwright. Each view is one frame: ?v=thumb, ?v=youtube or ?v=01 to 07.
// The pictures inside are real screenshots of the app (thumbnail/public/shots/, taken by the same
// script); the disk and drive are the app's own art (src/ui/components/FloppyDrive.tsx).
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { FloppyDrive } from "../src/ui/components/FloppyDrive.tsx";
import mcpRun from "../docs/kiro-runs/mcp-lotus-oracle.txt?raw";
import "../src/ui/tokens.css";
import "../src/ui/styles/app.css";
import "./thumb.css";

const view = new URLSearchParams(location.search).get("v") ?? "thumb";

function Window({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <figure className={`win ${className}`}>
      <div className="win__bar" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>localhost:4173</span>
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

/** Cells that rise from the disk to the screen: values m21tab.wk3 stores (T45, U45, V45, and V44 in red). */
const RISING: [string, "ok" | "bad"][] = [
  ["0.2925742", "ok"],
  ["0.341", "ok"],
  ["0.0449156", "ok"],
  ["0.0122810", "bad"],
];

function Thumb({ wide }: { wide?: boolean }) {
  return (
    <main className={wide ? "frame frame--youtube" : "frame frame--thumb"}>
      <Floor />
      <header className="thumb__copy">
        <p className="eyebrow">Kiroween 2026 · Resurrection</p>
        <h1 className="thumb__title">Lazarus 1-2-3</h1>
        <p className="thumb__line">Dead files. Living proof.</p>
      </header>
      <div className="thumb__art">
        <div className="thumb__drive">
          <FloppyDrive label="M21TAB.WK3" />
        </div>
        <div className="thumb__rising" aria-hidden="true">
          {RISING.map(([v, k], i) => (
            <span key={v} className={`chip-rise chip-rise--${k} chip-rise--${i}`}>
              {v}
            </span>
          ))}
        </div>
        <img className="thumb__screen" src="/shots/boot-rise-screen.png" alt="The 1991 file's cells, formulas risen: green matched, one red" />
      </div>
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
    <Card n="01" title="Boot it from the floppy" line="The stored cells come up on a text screen, then every formula rises, re-derived: green when it matches, red when it does not.">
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
    <Card n="04" title="Approve a fix" line="The one value that explains it, back-solved and checked, no model. You decide; V44 turns green as Repaired, logged.">
      <Window src="/shots/repair.png" alt="The proposed repair, approved" />
    </Card>
  ),
  "05": () => (
    <Card n="05" title="A floppy with stakes" line="U.S. deficits from 1789 to 1993, as shipped on the February 1993 federal budget diskette. 990 cells, read as stored.">
      <Window src="/shots/budget.png" alt="OMB Table 1.1 on the text screen" />
    </Card>
  ),
  "06": () => (
    <Card n="06" title="Leave with proof" line="An XLSX with the values the file remembered, and a provenance report: SHA-256, every status and reason, your decisions.">
      <Window src="/shots/report.png" alt="The provenance report" />
    </Card>
  ),
  "07": () => (
    <Card n="07" title="Built spec-first with Kiro" line="14 specs, steering, hooks and our own MCP server. Kiro checks the real files through it instead of guessing.">
      <figure className="win term">
        <div className="win__bar" aria-hidden="true">
          <i />
          <i />
          <i />
          <span>kiro-cli chat --agent lazarus</span>
        </div>
        <pre className="term__tools">{mcpRun.split("----- stderr -----")[1]!.split("-----")[0]!.trim().split("\n").slice(0, 4).join("\n")}</pre>
        <pre>{`…\n${mcpRun.slice(mcpRun.indexOf("The mismatched cell is V44"), mcpRun.indexOf("The diagnostics are")).trim()}`}</pre>
      </figure>
    </Card>
  ),
};

const root = createRoot(document.getElementById("root")!);
root.render(view === "thumb" ? <Thumb /> : view === "youtube" ? <Thumb wide /> : (CARDS[view] ?? CARDS["01"]!)());
