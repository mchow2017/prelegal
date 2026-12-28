import { describe, expect, it } from "vitest";

import { loadMutualNdaTemplates } from "./templates";

/**
 * Guards the link between this package and the dataset in `templates/`: if the
 * directory moves or the Mutual NDA files are renamed, this fails here rather
 * than as an empty agreement in front of a user.
 */
describe("loadMutualNdaTemplates", () => {
  it("reads the cover page and the standard terms", async () => {
    const templates = await loadMutualNdaTemplates();

    expect(templates.coverPage).toContain("Mutual Non-Disclosure Agreement");
    expect(templates.standardTerms).toContain("Standard Terms");
  });

  it("returns templates that still carry the anchors fill.ts depends on", async () => {
    const templates = await loadMutualNdaTemplates();

    expect(templates.coverPage).toContain("[Today\u2019s date]");
    expect(templates.coverPage).toContain("Governing Law: [Fill in state]");
    expect(templates.standardTerms).toContain('<span class="coverpage_link">');
  });
});
