import { describe, expect, it } from "vitest";

import { renderMarkdown } from "./markdown";

describe("renderMarkdown", () => {
  // Regression: marked's default <input type="checkbox"> is disabled, which
  // Chrome prints grey-on-grey, and the CSS tick relied on ::after, which
  // Firefox does not render on form controls -- so the printed PDF lost which
  // option had been chosen.
  it("renders task list boxes as glyphs, not form controls", () => {
    const html = renderMarkdown("- [x] Chosen\n- [ ] Not chosen\n");

    expect(html).not.toContain("<input");
    expect(html).toContain("\u2612");
    expect(html).toContain("\u2610");
  });

  it("gives each box an accessible name", () => {
    const html = renderMarkdown("- [x] Chosen\n- [ ] Not chosen\n");

    expect(html).toContain('aria-label="Selected"');
    expect(html).toContain('aria-label="Not selected"');
  });

  it("renders the signature block as a table", () => {
    const html = renderMarkdown("| | A | B |\n| :--- | :---: | :---: |\n| Title | x | y |\n");

    expect(html).toContain("<table>");
    expect(html).toContain("<td");
  });

  it("passes through the inline HTML the templates and fill.ts rely on", () => {
    const html = renderMarkdown('<label>hint</label>\n\n<span class="filled-value">x</span>\n');

    expect(html).toContain("<label>hint</label>");
    expect(html).toContain('<span class="filled-value">x</span>');
  });
});
