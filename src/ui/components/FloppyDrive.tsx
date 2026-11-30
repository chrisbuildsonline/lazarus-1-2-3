// Original art for the floppy boot (floppy-boot requirement 8 and 22): a 3.5-inch disk, shutter end
// first, slides down into a beige drive; the drive's light comes on once it is in. Inline SVG, no
// raster, no maker's name or logo; colours are the app's tokens, set by class in app.css. The label
// that stays above the slot carries the file's name.
export function FloppyDrive({ label }: { label: string }) {
  return (
    <svg className="floppy" viewBox="0 0 240 260" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="floppy-slot">
          <rect x="0" y="0" width="240" height="192" />
        </clipPath>
      </defs>
      <g clipPath="url(#floppy-slot)">
        <g className="floppy__disk">
          {/* body with the chamfered corner, label at the top, shutter at the bottom (it goes in first) */}
          <path className="floppy__body" d="M46 12h136l12 12v136a6 6 0 0 1-6 6H52a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z" />
          <rect className="floppy__label" x="62" y="22" width="116" height="62" rx="4" />
          <rect className="floppy__label-line" x="70" y="58" width="100" height="2" rx="1" />
          <rect className="floppy__label-line" x="70" y="68" width="72" height="2" rx="1" />
          <text className="floppy__label-text" x="120" y="45" textAnchor="middle">
            {label.length > 14 ? `${label.slice(0, 13)}…` : label}
          </text>
          <rect className="floppy__shutter" x="82" y="112" width="76" height="54" rx="2" />
          <rect className="floppy__window" x="108" y="122" width="16" height="34" rx="2" />
          <rect className="floppy__notch" x="52" y="150" width="10" height="10" rx="1" />
        </g>
      </g>
      <g className="floppy__drive">
        <rect className="floppy__case" x="8" y="172" width="224" height="80" rx="12" />
        <rect className="floppy__bezel" x="20" y="182" width="200" height="20" rx="10" />
        <rect className="floppy__slot" x="34" y="189" width="172" height="6" rx="3" />
        <rect className="floppy__grille" x="64" y="222" width="96" height="3" rx="1.5" />
        <rect className="floppy__grille" x="64" y="231" width="96" height="3" rx="1.5" />
        <rect className="floppy__eject" x="180" y="220" width="30" height="14" rx="4" />
        <circle className="floppy__led" cx="34" cy="227" r="5" />
      </g>
    </svg>
  );
}
