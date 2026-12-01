// The Report step's data (report-tab spec, requirements 7 to 11): builds the report of the raised file as it
// stands, from the file, the macro queue and the repair log, through downloads.ts (the one UI file that loads
// src/report). The answer is kept with the inputs it was built from, so a view never shows the report of
// another file or of older decisions while the new one is being built.
import { useEffect, useState } from "react";
import type { MacroQueue } from "../../macro/index.ts";
import type { RepairLog } from "../../verify/repair.ts";
import type { RaisedFile } from "../../workers/verify-protocol.ts";
import { reportView, type ReportModel } from "../model/report-view.ts";

export type ReportState = { status: "loading" } | { status: "ready"; model: ReportModel } | { status: "none"; reason: string };

type Built = { file: RaisedFile; queue: MacroQueue | undefined; repairs: RepairLog; version: string; state: ReportState };

const LOADING: ReportState = { status: "loading" };

export function useReport(enabled: boolean, file: RaisedFile | undefined, queue: MacroQueue | undefined, repairs: RepairLog, version: string): ReportState {
  const [built, setBuilt] = useState<Built | null>(null);

  useEffect(() => {
    if (!enabled || !file) return;
    let live = true;
    const done = (state: ReportState) => live && setBuilt({ file, queue, repairs, version, state });
    void (async () => {
      try {
        const { buildReportData } = await import("../io/downloads.ts");
        const r = await buildReportData(file, version, queue, repairs);
        done(r.ok ? { status: "ready", model: reportView(r.report) } : { status: "none", reason: r.reason });
      } catch (e) {
        done({ status: "none", reason: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      live = false;
    };
  }, [enabled, file, queue, repairs, version]);

  const current = built !== null && built.file === file && built.queue === queue && built.repairs === repairs && built.version === version;
  return current ? built.state : LOADING;
}
