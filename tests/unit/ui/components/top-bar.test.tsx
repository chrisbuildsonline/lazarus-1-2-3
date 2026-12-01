// The top bar's way home (fix round 3): with a raised file the wordmark is a link home and a ghost
// button says "Open another file"; on the home view the wordmark is plain text.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TopBar } from "../../../../src/ui/components/TopBar.tsx";

describe("TopBar", () => {
  it("on the home view the wordmark is text, and there is no way home to offer", () => {
    const html = renderToStaticMarkup(<TopBar view="Summon" />);
    expect(html).not.toMatch(/<a /);
    expect(html).not.toMatch(/Open another file/);
  });

  it("with a file raised the wordmark links home and a button opens another file", () => {
    const html = renderToStaticMarkup(<TopBar view="Sheet" onHome={() => {}} />);
    expect(html).toMatch(/<a class="wordmark wordmark--home" href="\.\/"[^>]*>Lazarus 1-2-3<\/a>/);
    expect(html).toMatch(/<button type="button" class="btn-ghost topbar__home">Open another file<\/button>/);
  });

  it("on a phone only the wordmark goes home, to keep the bar on one line", () => {
    const html = renderToStaticMarkup(<TopBar view="Sheet" onHome={() => {}} compact />);
    expect(html).toMatch(/wordmark--home/);
    expect(html).not.toMatch(/topbar__home/);
  });
});
