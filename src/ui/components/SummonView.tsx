// The Summon view (DESIGN.md 4.1, requirements 4 to 7 and 15): title, subtitle, the one primary pill,
// the drop zone with its two pickers, the privacy and limits lines. A failed or unsupported file
// changes the pill; the panel sits above the drop zone, and a busy surface replaces it.
import { useRef, type ChangeEvent, type PointerEvent, type ReactNode } from "react";
import { COPY } from "../copy.ts";
import { DropZone } from "./DropZone.tsx";

export type SummonMode = "idle" | "failed" | "unsupported";

export type SummonViewProps = {
  mode: SummonMode;
  folderSupported: boolean;
  /** Progress surface; replaces the drop zone while a summon runs. */
  busy?: ReactNode;
  /** Error or unsupported panel. */
  panel?: ReactNode;
  onSample: () => void;
  /** The second sample: a real file with one mismatched cell, opened on that cell. */
  onMismatch?: () => void;
  /** The third sample: a real 1993 federal budget table, from a government diskette. */
  onStakes?: () => void;
  /** The second real finding: the 2002 allotment table with a typed total (fix round 4). */
  onTyped?: () => void;
  onFiles?: (files: FileList, from: "files" | "folder") => void;
  onDrop?: (dt: DataTransfer) => void;
};

const PRIMARY: Record<SummonMode, string> = { idle: COPY.summonPrimary, failed: COPY.tryAnother, unsupported: COPY.chooseAnother };

/** React has no typed prop for it; rendered as the plain attribute. */
const FOLDER_ATTRS = { webkitdirectory: "" } as Record<string, string>;

const Arrow = () => (
  <svg className="summon__mismatch-arrow" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/** Magic UI's MagicCard: a soft light that follows the pointer across a sample card (CSS reads --mx and --my). */
const spotlight = (e: PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - box.top}px`);
};

export function SummonView({ mode, folderSupported, busy, panel, onSample, onMismatch, onStakes, onTyped, onFiles, onDrop }: SummonViewProps) {
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const pickFiles = () => files.current?.click();
  const picked = (from: "files" | "folder") => (e: ChangeEvent<HTMLInputElement>) => {
    const list = e.currentTarget.files;
    if (list && list.length > 0) onFiles?.(list, from);
    e.currentTarget.value = "";
  };
  return (
    <main className="summon">
      <div className="summon__grid" aria-hidden="true" />
      {/* The first screen on a phone, down to the privacy line: the sticky pill sits below it, over
          empty canvas, and the limits line starts under the fold (F19). Desktop: display: contents. */}
      <div className="summon__fold">
        <div className="summon__head">
          <p className="summon__eyebrow">{COPY.summonEyebrow}</p>
          <h1 className="title title--summon" tabIndex={-1}>
            {COPY.summonTitle}
          </h1>
          <p className="summon__subtitle">{COPY.summonSubtitle}</p>
        </div>
        {/* The first ten seconds are the finding: the primary action opens the 1991 file whose V44
            its own inputs can no longer produce. The proof sample and the 1993 disk sit under it. */}
        <button type="button" className="btn-primary primary-sticky summon__primary" onClick={mode === "idle" ? onMismatch : pickFiles}>
          <span className="summon__beam" aria-hidden="true" />
          {PRIMARY[mode]}
        </button>
        {mode === "idle" && (
          <div className="summon__samples">
            <button type="button" className="btn-ghost summon__mismatch summon__proof" onClick={onSample} onPointerMove={spotlight}>
              <span className="summon__mismatch-mark summon__proof-mark" aria-hidden="true" />
              <span className="summon__mismatch-words">
                <span className="summon__mismatch-title">{COPY.sampleTitle}</span>
                <span className="summon__mismatch-meta">{COPY.sampleMeta}</span>
              </span>
              <Arrow />
            </button>
            <button type="button" className="btn-ghost summon__mismatch summon__stakes" onClick={onStakes} onPointerMove={spotlight}>
              <span className="summon__mismatch-mark summon__stakes-mark" aria-hidden="true" />
              <span className="summon__mismatch-words">
                <span className="summon__mismatch-title">{COPY.stakesTitle}</span>
                <span className="summon__mismatch-meta">{COPY.stakesMeta}</span>
              </span>
              <Arrow />
            </button>
            <button type="button" className="btn-ghost summon__mismatch summon__typed" onClick={onTyped} onPointerMove={spotlight}>
              <span className="summon__mismatch-mark summon__typed-mark" aria-hidden="true" />
              <span className="summon__mismatch-words">
                <span className="summon__mismatch-title">{COPY.typedTitle}</span>
                <span className="summon__mismatch-meta">{COPY.typedMeta}</span>
              </span>
              <Arrow />
            </button>
          </div>
        )}
        {panel}
        {busy ?? (
          <div className="summon__drop">
            <DropZone onActivate={pickFiles} onDrop={(dt) => onDrop?.(dt)} />
            <div className="summon__pickers">
              <button type="button" className="btn-text" onClick={pickFiles}>
                {COPY.chooseFile}
              </button>
              {folderSupported && (
                <>
                  <span className="summon__dot" aria-hidden="true">
                    ·
                  </span>
                  <button type="button" className="btn-text" onClick={() => folder.current?.click()}>
                    {COPY.chooseFolder}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        <input ref={files} type="file" accept=".wk1,.wks,.wk3,.dbf" multiple hidden onChange={picked("files")} />
        {folderSupported && <input ref={folder} type="file" multiple hidden {...FOLDER_ATTRS} onChange={picked("folder")} />}
        <p className="summon__privacy">{COPY.privacy}</p>
      </div>
      <div className="summon__foot">
        <p className="summon__limits">{COPY.limits}</p>
        <p className="summon__trademark">{COPY.trademark}</p>
      </div>
    </main>
  );
}
