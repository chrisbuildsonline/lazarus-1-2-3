# Kiro runs

Unedited output of real `kiro-cli` runs in this repo (kiro-cli 2.33.0), kept as evidence of how Kiro was used. Each `.txt` was written by `scripts/kiro-run.ts`, which runs the command and saves a short header (time, version, the exact command and prompt), then stdout and stderr exactly as printed, then the exit code. Nothing in them was edited afterwards. `tests/unit/docs/kiro-runs.test.ts` checks that each one is whole and that the README and the Devpost write-up link here.

| Run | What happened |
| --- | --- |
| [`spec-approve-fix-and-floppy-boot.txt`](spec-approve-fix-and-floppy-boot.txt) | Kiro read the steering and the existing specs, then wrote `.kiro/specs/approve-fix/` and `.kiro/specs/floppy-boot/` (requirements, design, tasks) before either feature had code. It tried to call `@lotus-oracle/verify_file` while writing and was refused, because that run trusted only `fs_read` and `fs_write`. |
| [`agent-lazarus.txt`](agent-lazarus.txt) | Kiro wrote the custom agent `.kiro/agents/lazarus.json`: the lotus-oracle MCP server, the steering files as resources, an `agentSpawn` hook and a `postToolUse` hook on `fs_write`. |
| [`mcp-lotus-oracle.txt`](mcp-lotus-oracle.txt) | `kiro-cli chat --agent lazarus` calls the project's MCP server: `verify_file` on the NOAA file (8 formulas, 7 matched, 1 mismatched, V44 stored 0.012281069011234387, recalculated ERR), `opcode_lookup` twice and `diff_workbooks`. Every number in its answer comes from the tools. |
| [`hook-opcode-coverage.txt`](hook-opcode-coverage.txt) | The command of `.kiro/hooks/opcode-coverage-check.kiro.hook` (on saving `src/formula/**` or `src/verify/**`), run by hand: 16 tests pass. |
| [`hook-parser-differential.txt`](hook-parser-differential.txt) | The command of `.kiro/hooks/parser-differential-tests.kiro.hook` (on saving `src/parser/**`), run by hand: 280 differential tests pass. |
| [`hook-agent-spawn.txt`](hook-agent-spawn.txt), [`agent-lazarus-hook-fix.txt`](agent-lazarus-hook-fix.txt), [`hook-agent-spawn-2.txt`](hook-agent-spawn-2.txt) | An experiment that did not work, kept as it happened. Asked to quote its `agentSpawn` hook output, the agent said plainly that it never received it. Kiro then raised the hook's timeout and output limit, and the second run still had no hook output. In `--no-interactive` runs of this kiro-cli version the spawn hook's output did not reach the model; the agent refused to make it up both times. |

Run one yourself: `bun scripts/kiro-run.ts chat <name> <trust-tools> "<prompt>"` (with `KIRO_AGENT=lazarus` for the custom agent), or `bun scripts/kiro-run.ts hook <name> .kiro/hooks/<file>.kiro.hook`.
