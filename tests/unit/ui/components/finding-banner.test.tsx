// The finding banner (fix round 3): the finding in words, and on phones the lost input as a cell, a
// dashed ghost while it is empty and solid once the person approves the repair.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FindingBanner } from "../../../../src/ui/components/FindingBanner.tsx";

const finding = "V44 remembers 0.01228107, but C44 is gone: its own inputs can't produce it.";

describe("FindingBanner", () => {
  it("is a labelled note with the finding and the lost input as a ghost cell", () => {
    const html = renderToStaticMarkup(<FindingBanner finding={finding} lost="C44" repaired={null} />);
    expect(html).toMatch(/role="note" aria-label="Finding"/);
    expect(html).toContain("but C44 is gone");
    expect(html).toMatch(/class="finding__cell is-ghost"[^>]*><span class="finding__ref">C44<\/span><span class="finding__val">empty<\/span>/);
  });

  it("after the approval the cell is solid with the restored value", () => {
    const html = renderToStaticMarkup(<FindingBanner finding={finding} lost="C44" repaired={{ input: "C44", value: "14.331", cell: "V44" }} />);
    expect(html).toMatch(/class="finding__cell is-restored"[^>]*><span class="finding__ref">C44<\/span><span class="finding__val">14.331<\/span>/);
    expect(html).toContain("Repaired by you");
  });

  it("while the sweep counts it keeps its place but is hidden", () => {
    const html = renderToStaticMarkup(<FindingBanner finding={finding} lost="C44" repaired={null} waiting />);
    expect(html).toMatch(/class="finding is-waiting"[^>]*aria-hidden="true"/);
  });
});
