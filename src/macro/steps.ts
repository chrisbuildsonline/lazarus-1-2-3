// The deterministic step parser: macro text in, steps out. Total (never throws), linear, no
// recursion. The raw slices of the steps join back to the input. Labels come from menu.ts only.
// A slash walks the menu tree of menu.ts (menu-tree spec, design.md "Reading a slash").
import { BRACE_COMMANDS, BRACE_KEYS, MENU_ROOT, type MenuEntry } from "./menu.ts";

export type Step = {
  kind: "key" | "command" | "menu" | "type" | "enter" | "unknown-key";
  raw: string;
  label: string;
  start: number;
  line: number;
  name?: string;
  args?: string[];
  path?: string[];
};
export type StepDiagnostic = { code: "unclosed-brace"; offset: number; message: string };

export function joinLines(lines: readonly string[]): { text: string; lineStarts: number[] } {
  const lineStarts: number[] = [];
  let at = 0;
  for (const l of lines) {
    lineStarts.push(at);
    at += l.length;
  }
  return { text: lines.join(""), lineStarts };
}

const typed = (raw: string) => `Type "${raw}"`;
const ESCAPES: Record<string, string> = { "{{}": "{", "{}}": "}", "{~}": "~" };
const OPEN_MENU = "Open the menu (no key follows)";
const unknownKey = (key: string) => `Unknown menu key "${key}"`;

function braceStep(inner: string): Pick<Step, "kind" | "label" | "name" | "args"> {
  const space = inner.indexOf(" ");
  const name = (space === -1 ? inner : inner.slice(0, space)).toUpperCase();
  const rest = space === -1 ? "" : inner.slice(space + 1).trim();
  const args = rest === "" ? [] : rest.split(",").map((a) => a.trim());
  const key = BRACE_KEYS.get(name);
  if (key) {
    const n = Number.parseInt(args[0] ?? "", 10);
    const times = key.countable && args.length === 1 && /^\d+$/.test(args[0]!) ? (n === 1 ? " once" : ` ${n} times`) : "";
    return { kind: "key", name, args, label: key.label(args) + times };
  }
  const command = BRACE_COMMANDS.get(name);
  if (command) return { kind: "command", name, args, label: command.label(args) };
  return { kind: "command", name, args, label: `Macro command ${name}${args.length ? ` with ${args.join(", ")}` : ""}` };
}

/** One menu level of a walk: its choices, the keywords chosen to reach it, and whether it stays open. */
type Frame = { entries: readonly MenuEntry[]; path: string[]; stays: boolean };
type Choose = { mode: "choose"; frames: Frame[]; start: number; chosen: number };
type Walk = Choose | { mode: "answer"; frames: Frame[]; left: number } | { mode: "unknown" } | null;
const ROOT: Frame = { entries: MENU_ROOT, path: [], stays: false };

export function parseSteps(text: string, lineStarts: readonly number[] = [0]): { steps: Step[]; diagnostics: StepDiagnostic[] } {
  const steps: Step[] = [];
  const diagnostics: StepDiagnostic[] = [];
  let lineIndex = 0;
  const lineOf = (start: number) => {
    while (lineIndex + 1 < lineStarts.length && lineStarts[lineIndex + 1]! <= start) lineIndex++;
    return lineIndex;
  };
  const push = (start: number, end: number, step: Omit<Step, "raw" | "start" | "line">) => steps.push({ ...step, raw: text.slice(start, end), start, line: lineOf(start) });
  const menuStep = (start: number, end: number, path: string[]) => push(start, end, { kind: "menu", label: path.join(" > "), path });
  const n = text.length;

  /** Reads the brace at i: pushes its step and returns where it ends and its kind; `end === n` after an unclosed brace. */
  const brace = (i: number): { end: number; kind: Step["kind"] } => {
    const three = text.slice(i, i + 3);
    if (ESCAPES[three]) {
      push(i, i + 3, { kind: "type", label: typed(ESCAPES[three]!) });
      return { end: i + 3, kind: "type" };
    }
    const j = text.indexOf("}", i + 1);
    if (j === -1) {
      diagnostics.push({ code: "unclosed-brace", offset: i, message: `the brace at offset ${i} is not closed; the rest is kept as typed text` });
      push(i, n, { kind: "type", label: typed(text.slice(i)) });
      return { end: n, kind: "type" };
    }
    const inner = text.slice(i + 1, j);
    if (inner.trim() === "") {
      push(i, j + 1, { kind: "type", label: typed(text.slice(i, j + 1)) });
      return { end: j + 1, kind: "type" };
    }
    const step = braceStep(inner);
    let end = j + 1;
    if (step.name === "GOTO") {
      let k = end;
      while (k < n && text[k] !== "~" && text[k] !== "{") k++;
      const to = text.slice(end, k);
      const done = k < n && text[k] === "~";
      end = done ? k + 1 : k;
      step.args = [to];
      step.label = `Go to ${to}${done ? "" : " (not finished)"}`;
    }
    push(i, end, step);
    return { end, kind: step.kind };
  };

  /** Typed text from i up to the next brace or tilde. */
  const typeRun = (i: number): number => {
    let k = i + 1;
    while (k < n && text[k] !== "{" && text[k] !== "~") k++;
    push(i, k, { kind: "type", label: typed(text.slice(i, k)) });
    return k;
  };

  /** Ends a choose walk at `end`: the keys chosen so far, or a slash with no key, become a step. */
  const closeChoose = (w: Choose, end: number) => {
    if (w.chosen > 0) menuStep(w.start, end, w.frames.at(-1)!.path);
    else if (end > w.start) push(w.start, end, { kind: "unknown-key", label: OPEN_MENU });
  };

  let walk: Walk = null;
  let i = 0;
  while (i < n) {
    const c = text[i]!;
    const w: Walk = walk;
    if (w?.mode === "choose") {
      if (c === "~" || c === "{") {
        closeChoose(w, i);
        walk = null;
        continue;
      }
      const frame: Frame = w.frames.at(-1)!;
      const key = c.toUpperCase();
      const hit: MenuEntry | undefined = frame.entries.find((e: MenuEntry) => e.key === key);
      if (!hit) {
        if (w.chosen > 0) {
          menuStep(w.start, i, frame.path);
          push(i, i + 1, { kind: "unknown-key", label: unknownKey(c) });
        } else push(w.start, i + 1, { kind: "unknown-key", label: unknownKey(c) });
        walk = { mode: "unknown" };
        i++;
        continue;
      }
      const path: string[] = [...frame.path, hit.name];
      i++;
      if (hit.children && hit.children.length > 0) {
        const next: Choose = { mode: "choose", frames: [...w.frames, { entries: hit.children, path, stays: hit.stays === true }], start: w.start, chosen: w.chosen + 1 };
        walk = next;
        continue;
      }
      menuStep(w.start, i, path);
      // Resume in the nearest open menu: a Quit leaves its own menu first (design.md "Reading a slash").
      let at = hit.quits ? w.frames.length - 2 : w.frames.length - 1;
      while (at >= 0 && !w.frames[at]!.stays) at--;
      const prompts = hit.quits ? 0 : hit.prompts;
      if (at < 0 || prompts === undefined) walk = null;
      else {
        const frames = w.frames.slice(0, at + 1);
        walk = prompts === 0 ? { mode: "choose", frames, start: i, chosen: 0 } : { mode: "answer", frames, left: prompts };
      }
      continue;
    }
    if (w?.mode === "answer") {
      if (c === "~") {
        push(i, i + 1, { kind: "enter", label: "Press Enter" });
        i++;
        walk = w.left <= 1 ? { mode: "choose", frames: w.frames, start: i, chosen: 0 } : { ...w, left: w.left - 1 };
      } else if (c === "{") {
        const b = brace(i);
        i = b.end;
        if (b.kind === "command") walk = null;
      } else i = typeRun(i);
      continue;
    }
    if (w?.mode === "unknown") {
      if (c === "~" || c === "{") {
        walk = null;
        continue;
      }
      push(i, i + 1, { kind: "unknown-key", label: unknownKey(c) });
      i++;
      continue;
    }
    if (c === "{") i = brace(i).end;
    else if (c === "~") {
      push(i, i + 1, { kind: "enter", label: "Press Enter" });
      i++;
    } else if (c === "/" && steps.at(-1)?.kind !== "type") {
      walk = { mode: "choose", frames: [ROOT], start: i, chosen: 0 };
      i++;
    } else i = typeRun(i);
  }
  const last: Walk = walk;
  if (last?.mode === "choose") closeChoose(last, n);
  return { steps, diagnostics };
}
