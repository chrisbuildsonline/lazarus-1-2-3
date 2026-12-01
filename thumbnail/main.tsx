// Thumbnail and gallery compositions for Devpost, YouTube and the README, rendered by
// scripts/thumbnails.ts with Playwright. Each view is one frame: ?v=thumb, ?v=youtube, ?v=loop or ?v=01 to 07.
// The pictures inside are real screenshots of the app (thumbnail/public/shots/, taken by the same
// script).
import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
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
 * The thumbnail (fix round 4): the true line in words, over the real floppy boot of the 1991 file,
 * with V44 red and C44 dashed where the lost input was. No moon, no jargon.
 */
function Thumb({ wide }: { wide?: boolean }) {
  return (
    <main className={wide ? "frame frame--youtube" : "frame frame--thumb"}>
      <Floor />
      <header className="thumb__copy">
        <p className="thumb__brand">Lazarus 1-2-3</p>
        <h1 className="thumb__title">
          This 1991 number
          <br />
          no longer checks out.
        </h1>
      </header>
      <img className="thumb__boot" src="/shots/boot-rise.png" alt="" />
    </main>
  );
}

/** The Kiro loop, for the README and Devpost (fix round 4): spec, agent, checks, MCP, hooks, transcript. */
function Loop() {
  const steps: [string, string, string][] = [
    ["1", "Spec", "Kiro writes .kiro/specs/<feature>: requirements, design, tasks"],
    ["2", "lazarus agent", "kiro-cli chat --agent lazarus, steering loaded; writes only src, tests, e2e, specs"],
    ["3", "Test first", "failing tests, then code, then typecheck, Vitest, Playwright: allowlisted commands only"],
    ["4", "Hooks", "postToolUse and stop append to docs/kiro-runs/hook-log.txt"],
    ["5", "Transcript", "saved unedited in docs/kiro-runs; reviewed, gated, committed"],
  ];
  return (
    <main className="frame frame--loop">
      <Floor />
      <header className="card__head">
        <Brand />
        <span className="card__n">How Kiro builds a feature here</span>
      </header>
      <ol className="loop">
        {steps.map(([n, t, d]) => (
          <li key={n} className="loop__step">
            <span className="loop__n">{n}</span>
            <strong className="loop__t">{t}</strong>
            <span className="loop__d">{d}</span>
          </li>
        ))}
      </ol>
      <div className="loop__mcp">
        <strong>lotus-oracle MCP</strong>
        <span>verify_file, opcode_lookup, diff_workbooks on the real 1990s files: numbers come from the parser and engine, never from the model</span>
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
    <Card n="01" title="The 1991 file boots, and one cell won't" line="The stored cells come up on a text screen, with C44 as a dashed ghost: the file lost it. Seven formulas rise green. V44 rises last and turns red: its own inputs can't produce the number it remembers.">
      <Window src="/shots/boot-rise.png" alt="The floppy boot of m21tab.wk3" />
    </Card>
  ),
  "02": () => (
    <Card n="02" title="160 of 160, proven" line="Each formula is recalculated by the app's own engine and checked against the number the 1980s file remembers.">
      <Window src="/shots/proof.png" alt="KSBASE.WK1, 100.0% verified" />
    </Card>
  ),
  "03": () => (
    <Card n="03" title="The lost input, next to its formula" line="NOAA, 1991: V44 divides by C44, and the file no longer holds C44. The ghost is pinned beside V44, and the drawer says why V44 gives ERR today.">
      <Window src="/shots/mismatch.png" alt="V44 mismatched, with its cause" />
    </Card>
  ),
  "04": () => (
    <Card n="04" title="The dead cell comes back" line="The one value that explains V44, worked out by undoing its arithmetic. You approve: 14.331 rises into C44, the ghost turns solid green, and 87.5% becomes 100.0% after repair, all of it logged.">
      <Window src="/shots/repair.png" alt="The proposed repair, approved" />
    </Card>
  ),
  "05": () => (
    <Card n="05" title="A 1990s federal budget, proven" line="The U.S. Labor Department's job-training budget, FY 1984 to 1999: Job Corps, summer jobs, disaster training. It opens on its first @SUM total; all 246 formulas are re-derived and match.">
      <Window src="/shots/budget.png" alt="The jobs budget on the text screen, its totals green" />
    </Card>
  ),
  "06": () => (
    <Card n="06" title="Leave with proof" line="An XLSX with the values the file remembered, and a provenance report: SHA-256, every status and reason, your decisions.">
      <Window src="/shots/report.png" alt="The provenance report" />
    </Card>
  ),
  "07": () => (
    <Card n="07" title="Kiro, on the real files" line="Kiro wrote every spec and built four features end to end: the dead cell, cross-sheet references, text results and the Report tab. It checks files through our own MCP server instead of guessing.">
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
          <span>kiro-cli chat: Kiro specs and builds text results</span>
        </div>
        <table className="term__table">
          <thead>
            <tr>
              <th>gnome647171-1.wks</th>
              <th>Formulas</th>
              <th>Matched</th>
              <th>Mismatched</th>
              <th>Unverifiable</th>
            </tr>
          </thead>
          <tbody>
            {buildRun
              .split("\n")
              .filter((l) => /^\| (Before|After) \|/.test(l))
              .map((l) => (
                <tr key={l}>
                  {l
                    .split("|")
                    .slice(1, -1)
                    .map((c, i) => (
                      <td key={i}>{plain(c)}</td>
                    ))}
                </tr>
              ))}
          </tbody>
        </table>
      </figure>
      </div>
    </Card>
  ),
};

const root = createRoot(document.getElementById("root")!);
root.render(view === "thumb" ? <Thumb /> : view === "youtube" ? <Thumb wide /> : view === "loop" ? <Loop /> : (CARDS[view] ?? CARDS["01"]!)());
