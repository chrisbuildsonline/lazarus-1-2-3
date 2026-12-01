import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// F23: Kiro use is shown, not claimed. docs/kiro-runs/ holds the unedited output of real kiro-cli
// runs, each written by scripts/kiro-run.ts with its header and exit code, and the write-ups link it.
const DIR = "docs/kiro-runs";
// hook-log.txt is not a transcript: the custom agent's hooks append one line to it per event.
const runs = readdirSync(DIR).filter((f) => f.endsWith(".txt") && f !== "hook-log.txt");
const read = (name: string) => readFileSync(`${DIR}/${name}`, "utf8");

describe("docs/kiro-runs", () => {
  it("holds a spec run, an MCP run and a hook run", () => {
    for (const f of ["spec-approve-fix-and-floppy-boot.txt", "mcp-lotus-oracle.txt", "hook-opcode-coverage.txt"]) expect(runs, f).toContain(f);
  });

  for (const f of runs) {
    it(`${f} is a whole transcript: the runner's header, stdout, stderr and the exit code`, () => {
      const text = read(f);
      expect(text).toMatch(/^(kiro-cli chat run|Kiro hook run by hand), \d{4}-\d{2}-\d{2}T/);
      expect(text).toMatch(/kiro-cli 2\.\d+\.\d+/);
      expect(text).toContain("----- stdout -----");
      expect(text).toContain("----- stderr -----");
      expect(text).toMatch(/----- exit code \d+ -----\n$/);
    });
  }

  it("the spec run wrote the two specs it was asked for", () => {
    const text = read("spec-approve-fix-and-floppy-boot.txt");
    expect(text).toContain("--trust-tools=fs_read,fs_write");
    expect(text).toMatch(/Creating requirements\.md/);
    for (const spec of ["approve-fix", "floppy-boot"]) for (const doc of ["requirements.md", "design.md", "tasks.md"]) expect(existsSync(`.kiro/specs/${spec}/${doc}`)).toBe(true);
  });

  it("the MCP run calls every lotus-oracle tool through the workspace agent, and each call completes", () => {
    const text = read("mcp-lotus-oracle.txt");
    expect(text).toContain("--agent lazarus");
    for (const tool of ["verify_file", "opcode_lookup", "diff_workbooks"]) expect(text).toContain(`[tool] Running: @lotus-oracle/${tool}`);
    expect(text).not.toMatch(/\[denied\]/);
    expect(text).toContain("0.012281069011234387");
  });

  it("the hook run is the configured command of a real .kiro hook, and it passed", () => {
    const text = read("hook-opcode-coverage.txt");
    const hook = JSON.parse(readFileSync(".kiro/hooks/opcode-coverage-check.kiro.hook", "utf8")) as { then: { command: string } };
    expect(text).toContain(`then: runCommand \`${hook.then.command}\``);
    expect(text).toMatch(/Tests\s+\d+ passed/);
    expect(text).toMatch(/----- exit code 0 -----/);
  });

  // agentSpawn is configured too, but kiro-cli 2.33.0 did not run it in --no-interactive sessions.
  it("hook-log.txt holds only the lines the agent's hooks write, and postToolUse and stop fired", () => {
    const lines = read("hook-log.txt").trim().split("\n");
    for (const l of lines) expect(l).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ (agentSpawn [0-9a-f]{7,}|postToolUse fs_write .*|stop .*)$/);
    for (const hook of ["postToolUse", "stop"]) expect(lines.some((l) => l.split(" ")[1] === hook), hook).toBe(true);
  });

  it("README.md and docs/devpost.md link the transcripts", () => {
    for (const f of ["README.md", "docs/devpost.md"]) expect(readFileSync(f, "utf8"), f).toMatch(/docs\/kiro-runs\//);
  });
});
