// Runs kiro-cli (or a Kiro hook's command) and keeps what it printed, unedited, as a transcript in
// docs/kiro-runs/<name>.txt: a short header written by this script (date, kiro-cli version, the
// exact command), then stdout and stderr byte for byte, then the exit code.
//   bun scripts/kiro-run.ts chat <name> <trust-tools> "<prompt>"   (KIRO_AGENT=<agent> adds --agent)
//   bun scripts/kiro-run.ts hook <name> .kiro/hooks/<file>.kiro.hook
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const [mode, name, arg, prompt] = process.argv.slice(2);
if (!mode || !name || !arg || (mode === "chat" && !prompt) || !/^[a-z0-9-]+$/.test(name)) {
  console.error('usage: bun scripts/kiro-run.ts chat <name> <trust-tools> "<prompt>" | hook <name> <hook file>');
  process.exit(2);
}

const version = spawnSync("kiro-cli", ["--version"], { encoding: "utf8" }).stdout.trim();
let command: string[];
let header: string[];
if (mode === "chat") {
  const agent = process.env.KIRO_AGENT ? ["--agent", process.env.KIRO_AGENT] : [];
  command = ["kiro-cli", "chat", "--no-interactive", ...agent, `--trust-tools=${arg}`, prompt!];
  header = [`kiro-cli chat run, ${new Date().toISOString()}`, `version: ${version}`, `cwd: repo root`, `command: kiro-cli chat --no-interactive ${agent.join(" ")}${agent.length ? " " : ""}--trust-tools=${arg} <prompt>`, "prompt:", prompt!];
} else {
  const hook = JSON.parse(readFileSync(arg, "utf8")) as { name: string; when: { type: string; patterns: string[] }; then: { type: string; command: string } };
  command = ["bash", "-c", hook.then.command];
  header = [
    `Kiro hook run by hand, ${new Date().toISOString()}`,
    `kiro-cli: ${version}`,
    `hook file: ${arg}`,
    `hook: ${hook.name}`,
    `when: ${hook.when.type} ${hook.when.patterns.join(", ")}`,
    `then: ${hook.then.type} \`${hook.then.command}\``,
  ];
}

const run = spawnSync(command[0]!, command.slice(1), { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, NO_COLOR: "1", CI: "1" } });
const [out, err, code] = [run.stdout ?? "", run.stderr ?? "", run.status ?? 1];
const text = [...header, "", "----- stdout -----", out, "----- stderr -----", err, `----- exit code ${code} -----`, ""].join("\n");
mkdirSync("docs/kiro-runs", { recursive: true });
writeFileSync(`docs/kiro-runs/${name}.txt`, text);
console.log(`docs/kiro-runs/${name}.txt (exit ${code}, ${text.length} chars)`);
process.exit(code);
