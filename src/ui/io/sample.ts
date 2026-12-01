// The bundled samples (requirement 14): one GET of a build asset from the app origin. `?url&no-inline`
// keeps each a file under /assets/ (task 3 probe, finding a). The bytes then take the dropped-file path.
// KSBASE.WK1 is the proof (160 of 160 matched); m21tab.wk3 is the real mismatch (NOAA, V44 = L44/C44
// with no C44 left in the file), and it opens on that cell. TEPBAH.WK1 is the federal job-training
// budget, FY 1984 to 1999, as the Department of Labor published it (246 formulas).
import ksbaseUrl from "../../../fixtures/ksbase/KSBASE.WK1?url&no-inline";
import m21Url from "../../../fixtures/noaa-ala-wai-m21/m21tab.wk3?url&no-inline";
import dolUrl from "../../../fixtures/dol-eta-budget-1999/TEPBAH.WK1?url&no-inline";
import typedUrl from "../../../fixtures/dol-eta-dw-2002/02DW.WK1?url&no-inline";
import macrosUrl from "../../../fixtures/macros/macros.wk1?url&no-inline";
import type { SummonOpen } from "../model/app-state.ts";

export type SampleKind = "proof" | "mismatch" | "stakes" | "typed" | "macros";

export const SAMPLES: Record<SampleKind, { name: string; url: string; open?: SummonOpen }> = {
  proof: { name: "KSBASE.WK1", url: ksbaseUrl },
  mismatch: { name: "m21tab.wk3", url: m21Url, open: { filter: "mismatched", cell: "V44" } },
  // The stakes sample (floppy-boot 25 to 27): the U.S. Department of Labor's job-training budget,
  // FY 1984 to 1999, with its 246 formulas; it opens on F13, its first @SUM total (fix round 3).
  stakes: { name: "TEPBAH.WK1", url: dolUrl, open: { filter: "all", cell: "F13" } },
  // The second real finding (fix round 4): the Labor Department's 2002 dislocated-worker allotments,
  // whose PY 2001 State Total (C64) is typed by hand beside @SUM totals. It opens on D64, the @SUM next to it.
  typed: { name: "02DW.WK1", url: typedUrl, open: { filter: "all", cell: "D64" } },
  // A synthetic file with two named macros, an unnamed block and an unknown opcode (README "Macros").
  macros: { name: "macros.wk1", url: macrosUrl },
};

export const SAMPLE_NAME = SAMPLES.proof.name;

export async function loadSample(kind: SampleKind = "proof"): Promise<File> {
  const { name, url } = SAMPLES[kind];
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return new File([await response.arrayBuffer()], name);
}
