// The app: the reducer and the worker client (useRaise), and the switch between the Summon view and
// a raised file's three steps, Sheet, Macros and Report (requirement 1; macro spec requirement 59;
// report-tab spec). Each view has
// one h1, sets document.title, and takes focus on its h1 when it replaces the other view.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COPY } from "./copy.ts";
import { counts } from "../macro/index.ts";
import { ErrorPanel } from "./components/ErrorPanel.tsx";
import { MacrosStep } from "./components/MacrosView.tsx";
import { ProgressSurface, type ProgressPhase } from "./components/ProgressSurface.tsx";
import { ReportView } from "./components/ReportView.tsx";
import { SheetView } from "./components/SheetView.tsx";
import { SummonView, type SummonMode } from "./components/SummonView.tsx";
import { Toasts } from "./components/Toast.tsx";
import { StepTabs } from "./components/StepTabs.tsx";
import { TopBar } from "./components/TopBar.tsx";
import { NARROW, PHONE, REDUCED_MOTION, useMatchMedia } from "./hooks/useMatchMedia.ts";
import { useRaise } from "./hooks/useRaise.ts";
import { useReport } from "./hooks/useReport.ts";
import { BootOverlay } from "./components/BootOverlay.tsx";
import { shouldPlayBoot } from "./io/boot-setting.ts";
import type { DownloadKind } from "./model/file-names.ts";
import { collectDropped } from "./io/drop.ts";
import { createAppExplainer } from "./io/explainer.ts";
import { loadSample, SAMPLES, type SampleKind } from "./io/sample.ts";
import type { AppState } from "./model/app-state.ts";
import type { FoundFile, Skipped } from "./model/entries.ts";
import { withRepairs } from "./model/repairs.ts";
import { emptyLog, type RepairAction } from "../verify/repair.ts";

const UNFINISHED = new Set(["queued", "reading", "checking"]);

type HistoryEntry = { lazarus: "file"; step: AppState["step"]; cell: string | null; depth: number };
/** Deep links: ?sample=noaa and the like open a sample (fix round 4). */
const SAMPLE_SLUG: Record<SampleKind, string> = { mismatch: "noaa", proof: "ksbase", stakes: "budget", typed: "allotments", macros: "macros" };
const SLUG_SAMPLE = Object.fromEntries(Object.entries(SAMPLE_SLUG).map(([k, v]) => [v, k as SampleKind]));

/** The walk through the real files: the 1991 finding, the typed total, the budget that holds. */
const NEXT: Partial<Record<SampleKind, { kind: SampleKind; label: string }>> = {
  mismatch: { kind: "typed", label: COPY.nextTyped },
  typed: { kind: "stakes", label: COPY.nextMoney },
};

const SAMPLE_LINE: Record<SampleKind, string> = { proof: COPY.sampleLine, mismatch: COPY.mismatchSampleLine, stakes: COPY.stakesSampleLine, typed: COPY.typedSampleLine, macros: COPY.macrosSampleLine };

const copyText =(text: string) => void navigator.clipboard?.writeText(text);

/** A picked file keeps its path inside a picked folder (requirement 9). */
const fromList = (list: FileList): FoundFile<File>[] => Array.from(list, (file) => ({ path: file.webkitRelativePath || file.name, name: file.name, size: file.size, file }));

export function App() {
  const { state, dispatch, summon } = useRaise();
  const phone = useMatchMedia(PHONE);
  const narrow = useMatchMedia(NARROW);
  const explainer = useMemo(createAppExplainer, []);
  const folderSupported = useMemo(() => "webkitdirectory" in document.createElement("input"), []);
  const [fromSample, setFromSample] = useState<SampleKind | null>(null);
  const title = useRef<HTMLHeadingElement | null>(null);
  const firstView = useRef(true);
  const preparing = useRef(false);
  const [preparingKind, setPreparingKind] = useState<DownloadKind | null>(null);
  // The floppy boot (floppy-boot spec): armed when one file is summoned, played over its Sheet view.
  const reduced = useMatchMedia(REDUCED_MOTION);
  const [boot, setBoot] = useState<"off" | "armed" | "done">("off");
  const arm = useCallback((count: number) => setBoot(count === 1 && shouldPlayBoot() ? "armed" : "off"), []);
  const endBoot = useCallback(() => setBoot("done"), []);

  const selected = state.items.find((i) => i.id === state.selectedId);
  const file = state.view === "sheet" ? selected?.raised : undefined;
  const queue = file && selected ? state.queues[selected.id] : undefined;
  const macros = file !== undefined && queue !== undefined && state.step === "macros";
  const report = file !== undefined && queue !== undefined && state.step === "report";
  const repairs = (selected && state.repairs[selected.id]) || emptyLog;
  const shown = useMemo(() => (file ? withRepairs(file, repairs) : undefined), [file, repairs]);
  // The Report step builds the report as it stands: the file, the macro decisions and the repair log.
  const reportState = useReport(report, file, queue, repairs, __LAZARUS_VERSION__);
  const booting = boot === "armed" && state.view === "sheet" && file !== undefined && state.items.length === 1;
  const pageTitle = report ? COPY.reportPageTitle(file.name) : macros ? COPY.macroPageTitle(file.name) : COPY.pageTitle(file ? file.name : COPY.summonTab);

  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);

  // History (fix rounds 3 and 4). Raising a file pushes an entry; so do a step tab and an open cell,
  // so Back closes the cell, then steps back through the tabs, then goes home. Decisions are app
  // state and stay. A sample gets a shareable URL (?sample=noaa); closing a cell is a step back.
  const goHome = useCallback(() => {
    setBoot("off");
    setFromSample(null);
    dispatch({ type: "reset" });
  }, [dispatch]);
  const home = useCallback(() => (history.state?.lazarus ? history.go(-history.state.depth) : goHome()), [goHome]);
  const closeCell = useCallback(() => (history.state?.cell ? history.back() : dispatch({ type: "closeCell" })), [dispatch]);
  useEffect(() => {
    if (state.view !== "sheet") return;
    const h: HistoryEntry | null = history.state?.lazarus ? history.state : null;
    const cell = state.cell?.address ?? null;
    if (!h) {
      const base: HistoryEntry = { lazarus: "file", step: state.step, cell: null, depth: 1 };
      history.pushState(base, "", fromSample ? `?sample=${SAMPLE_SLUG[fromSample]}` : undefined);
      if (cell) history.pushState({ ...base, cell, depth: 2 }, "");
      return;
    }
    if (h.step === state.step && h.cell === cell) return;
    // Cell to cell, and a step tab taken from an open cell, replace the cell's entry: Back from the
    // Report tab goes to the sheet, and one more Back goes home (fix round 5).
    if ((h.step === state.step && h.cell && cell) || (h.step !== state.step && h.cell)) history.replaceState({ ...h, step: state.step, cell }, "");
    else history.pushState({ lazarus: "file", step: state.step, cell, depth: h.depth + 1 }, "");
  }, [state.view, state.step, state.cell?.address, fromSample]);
  useEffect(() => {
    const pop = (e: PopStateEvent) => {
      const h = e.state as HistoryEntry | null;
      if (!h?.lazarus) return goHome();
      dispatch({ type: "setStep", step: h.step });
      if (h.cell) dispatch({ type: "openCell", address: h.cell });
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, [goHome, dispatch]);

  // A chosen row remounts the sheet (it is keyed by file), so the focus goes back to that row.
  const rowFocus = useRef(false);
  useEffect(() => {
    if (!rowFocus.current) return;
    rowFocus.current = false;
    document.querySelector<HTMLElement>(".batch-row.is-selected")?.focus();
  }, [state.selectedId]);
  const selectFile = (id: number) => {
    if (id !== state.selectedId) rowFocus.current = true;
    dispatch({ type: "selectFile", id });
  };

  // Focus the new view's h1 when the view or the step changes, not on the first paint of the page.
  // Arrow keys on the step tabs keep the focus on the tab, as in any tab list. A view that opens with
  // the phone cell sheet (the mismatch sample) keeps the focus in that modal dialog.
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    if (document.activeElement?.closest('.step-tabs, [role="dialog"]')) return;
    (title.current ?? document.querySelector<HTMLElement>("h1"))?.focus();
  }, [state.view, state.step]);

  // When the boot ends, the focus goes where the view would have put it: the phone cell sheet's close
  // button when the view opened on a cell, else the h1.
  useEffect(() => {
    if (boot !== "done") return;
    (document.querySelector<HTMLElement>(".drawer--sheet .btn-icon") ?? title.current)?.focus();
  }, [boot]);

  // Requirement 67: a decision or an undo is announced in an info toast.
  const decide = (id: string, decision: "approve" | "reject") => {
    const item = queue?.items.find((i) => i.id === id);
    if (!item || item.status === (decision === "approve" ? "approved" : "rejected")) return;
    dispatch({ type: "decide", id, decision, at: new Date().toISOString() });
    dispatch({ type: "toast", kind: "info", text: decision === "approve" ? COPY.toastApproved : COPY.toastRejected });
  };
  // approve-fix 21 and 22: a repair decision is recorded with its time and announced in a toast.
  const decideRepair = (cell: string, action: RepairAction) => {
    dispatch({ type: "repair", sheet: state.sheetIndex, cell, action, at: new Date().toISOString() });
    const input = file?.sheets[state.sheetIndex]?.repairs?.find((r) => r.cell === cell)?.input.address ?? "";
    const text = action === "approve" ? COPY.repairToastApproved(cell, input) : action === "reject" ? COPY.repairToastRejected(cell) : COPY.repairToastUndone;
    // On a phone the decision shows in place (the cell sheet's title, its bar, the live region), so no
    // toast covers the screen (fix round 4).
    // The decision shows in place (the card, the banner, the after-repair chip) and in the live region,
    // so no toast covers the grid or the cell sheet (fix rounds 4 and 5). Undo keeps its toast.
    if (action === "undo") dispatch({ type: "toast", kind: "info", text });
  };
  const undoLast = () => {
    if (!queue || queue.history.length === 0) return;
    dispatch({ type: "undo" });
    dispatch({ type: "toast", kind: "info", text: COPY.toastUndone });
  };

  // The mismatch sample opens filtered to Mismatched with V44's drawer open: the red cell and its cause.
  const summonSample = useCallback(
    async (kind: SampleKind) => {
      try {
        const sample = await loadSample(kind);
        const { name, open } = SAMPLES[kind];
        setFromSample(kind);
        arm(kind === "macros" ? 0 : 1);
        await summon([{ path: name, name, size: sample.size, file: sample }], [], open);
        // The macro sample opens on its queue.
        if (kind === "macros") dispatch({ type: "setStep", step: "macros" });
      } catch (e) {
        dispatch({ type: "toast", kind: "error", text: e instanceof Error ? e.message : String(e) });
      }
    },
    [summon, dispatch, arm],
  );

  // Deep links: ?sample=noaa (or ksbase, budget, macros) opens that sample once, on the first load. The
  // landing entry becomes the start page, so Back from the sample goes home.
  useEffect(() => {
    const kind = SLUG_SAMPLE[new URLSearchParams(location.search).get("sample") ?? ""];
    if (!kind) return;
    history.replaceState(null, "", location.pathname);
    void summonSample(kind);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on the first load
  }, []);

  const summonFiles = useCallback(
    (found: FoundFile<File>[], skipped: Skipped[] = []) => {
      setFromSample(null);
      arm(found.length);
      void summon(found, skipped);
    },
    [summon, arm],
  );

  // collectDropped reads every entry before its first await, so it runs inside the event.
  const summonDropped = useCallback((dt: DataTransfer) => void collectDropped<File>(dt).then(({ found, skipped }) => summonFiles(found, skipped)), [summonFiles]);

  // Requirement 13: a file dropped anywhere on the page never makes the browser open it. A drop
  // beside the zone, or on the Sheet view, starts a new summon like a drop on the zone.
  useEffect(() => {
    const over = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    };
    const dropped = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files.length > 0) summonDropped(e.dataTransfer);
    };
    window.addEventListener("dragover", over);
    window.addEventListener("drop", dropped);
    return () => {
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", dropped);
    };
  }, [summonDropped]);

  // Requirement 56: "Preparing…" is painted before the work starts, then a toast says it started.
  const download = async (kind: DownloadKind) => {
    if (!file || preparing.current) return;
    preparing.current = true;
    setPreparingKind(kind);
    try {
      await new Promise((done) => requestAnimationFrame(done));
      const { buildDownload, saveBlob } = await import("./io/downloads.ts");
      const result = await buildDownload(kind, file, __LAZARUS_VERSION__, queue, repairs);
      if (!result.ok) return dispatch({ type: "toast", kind: "error", text: result.reason });
      const { name, data, mime } = result.download;
      saveBlob<HTMLAnchorElement>(document, URL, name, data as BlobPart, mime);
      dispatch({ type: "toast", kind: "info", text: COPY.downloadStarted(name) });
    } catch (e) {
      dispatch({ type: "toast", kind: "error", text: COPY.downloadFailed(e instanceof Error ? e.message : String(e)) });
    } finally {
      preparing.current = false;
      setPreparingKind(null);
    }
  };
  const downloadButton = (kind: DownloadKind, label: string, className: string, disabled = false) => {
    const busy = preparingKind === kind;
    return (
      <button type="button" className={className} aria-disabled={busy || disabled || undefined} onClick={busy || disabled ? undefined : () => void download(kind)}>
        {busy ? COPY.preparing : label}
      </button>
    );
  };

  const dismiss = useCallback((id: number) => dispatch({ type: "dismissToast", id }), [dispatch]);

  let body;
  let primary;
  const steps =
    file && selected && queue ? <StepTabs step={state.step} waiting={counts(queue).pending} under={phone} onStep={(step) => dispatch({ type: "setStep", step })} /> : undefined;
  const titleRef = (el: HTMLHeadingElement | null) => {
    title.current = el;
  };
  if (file && selected && queue && report) {
    // The Report step holds all three downloads, so the top bar has no second Download XLSX (report-tab 26).
    const noHash = file.sha256 === null;
    body = (
      <ReportView
        key={selected.id}
        file={file.name}
        status={reportState.status}
        model={reportState.status === "ready" ? reportState.model : null}
        reason={reportState.status === "none" ? reportState.reason : null}
        titleRef={titleRef}
        steps={phone ? steps : undefined}
        actions={
          <>
            {downloadButton("report-html", COPY.downloadHtml, "btn-ghost", noHash)}
            {downloadButton("report-json", COPY.downloadJson, "btn-ghost", noHash)}
            {downloadButton("xlsx", COPY.downloadXlsx, "btn-primary")}
          </>
        }
      />
    );
  } else if (file && selected && queue && macros) {
    // The workbook download stays in reach on the Macros step too (F22), as a secondary button:
    // Approve is this step's one primary action.
    primary = downloadButton("xlsx", COPY.downloadXlsx, "btn-ghost topbar__download");
    body = (
      <MacrosStep
        key={selected.id}
        queue={queue}
        fileKey={`${state.batchId}:${selected.id}`}
        explainer={explainer}
        lastFocus={state.lastFocus}
        narrow={narrow}
        format={file.format}
        noteLines={file.macroNotes}
        onMacroSample={file.name === SAMPLES.macros.name ? undefined : () => void summonSample("macros")}
        lineCounts={Object.fromEntries(file.macros.map((m) => [m.id, m.lines.length]))}
        steps={phone ? steps : undefined}
        titleRef={titleRef}
        onDecide={decide}
        onUndo={undoLast}
        onExplained={(itemId, explanation) => dispatch({ type: "explained", batchId: state.batchId, fileId: selected.id, itemId, explanation })}
        onFocusDone={() => dispatch({ type: "focusDone" })}
      />
    );
  } else if (file && shown && selected) {
    primary = downloadButton("xlsx", COPY.downloadXlsx, "btn-primary primary-sticky");
    // Requirement 53: without a fingerprint the reports are off, with the reason in view.
    const noHash = file.sha256 === null;
    body = (
      <SheetView
        key={selected.id}
        file={shown}
        items={state.items}
        skipped={state.skipped}
        selectedId={state.selectedId}
        phone={phone}
        filter={state.filter}
        sheetIndex={state.sheetIndex}
        onSelectSheet={(index) => dispatch({ type: "selectSheet", index })}
        cell={state.cell?.address ?? null}
        aim={state.aim}
        sampleLine={fromSample !== null && file.name === SAMPLES[fromSample].name ? SAMPLE_LINE[fromSample] : null}
        titleRef={titleRef}
        steps={phone ? steps : undefined}
        links={
          <>
            {downloadButton("report-html", COPY.downloadHtml, "btn-text", noHash)}
            <span aria-hidden="true">·</span>
            {downloadButton("report-json", COPY.downloadJson, "btn-text", noHash)}
            {noHash && <span className="sheet__reason">{COPY.noFingerprint}</span>}
            {/* After the 1991 finding, the second one (a typed total), then the budget where every total holds. */}
            {fromSample !== null && NEXT[fromSample] && file.name === SAMPLES[fromSample].name && (
              <>
                <span className="sheet__sep--next" aria-hidden="true">·</span>
                <button type="button" className="btn-text sheet__next" onClick={() => void summonSample(NEXT[fromSample]!.kind)}>
                  {NEXT[fromSample]!.label}
                </button>
              </>
            )}
          </>
        }
        onSelectFile={selectFile}
        onFilter={(filter) => dispatch({ type: "setFilter", filter })}
        onOpenCell={(address) => dispatch({ type: "openCell", address })}
        onCloseCell={closeCell}
        onCopy={copyText}
        repairs={repairs}
        onRepair={decideRepair}
        quiet={boot !== "off"}
      />
    );
  } else {
    title.current = null;
    const index = state.items.findIndex((i) => UNFINISHED.has(i.phase));
    const current = state.items[index];
    const panel = state.panel;
    const mode: SummonMode = panel === null ? "idle" : panel.kind === "unsupported" || panel.kind === "skipped" ? "unsupported" : "failed";
    const reason = state.items.find((i) => i.failure)?.failure?.reason;
    body = (
      <SummonView
        mode={mode}
        folderSupported={folderSupported}
        busy={current && boot !== "armed" && <ProgressSurface name={current.name} phase={current.phase as ProgressPhase} index={index} count={state.items.length} />}
        panel={panel && <ErrorPanel kind={panel.kind} reason={reason} lines={panel.lines} onCopy={copyText} />}
        onSample={() => void summonSample("proof")}
        onMismatch={() => void summonSample("mismatch")}
        onStakes={() => void summonSample("stakes")}
        onTyped={() => void summonSample("typed")}
        onFiles={(list) => summonFiles(fromList(list))}
        onDrop={summonDropped}
      />
    );
  }

  return (
    <>
      <div className="page" inert={booting || undefined} data-booting={booting || undefined}>
        <TopBar view={report ? COPY.viewReport : macros ? COPY.macrosTitle : file ? COPY.viewSheet : ""} primary={primary} steps={phone ? undefined : steps} onHome={state.view === "sheet" ? home : undefined} onReplay={file && state.items.length === 1 && !booting ? () => setBoot("armed") : undefined} compact={phone} />
        {body}
        <Toasts toasts={state.toasts} onDismiss={dismiss} />
      </div>
      {booting && <BootOverlay file={file} phone={phone} reduced={reduced} onEnd={endBoot} />}
    </>
  );
}
