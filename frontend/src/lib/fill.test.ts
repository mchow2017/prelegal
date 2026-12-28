import { describe, expect, it } from "vitest";

import { fillMnda, type MndaTemplates } from "./fill";
import { defaultMndaValues, type MndaValues } from "./mnda";
import { loadMutualNdaTemplates } from "./templates";

/**
 * These run against the real templates in `templates/`, not fixtures. That is
 * deliberate: the fill rules are anchored to the templates' exact wording, so
 * a test against a copy would keep passing after the templates changed
 * underneath it -- exactly the failure the warning mechanism exists to catch.
 */
const templates: MndaTemplates = await loadMutualNdaTemplates();

const EFFECTIVE_DATE = "2027-01-15";

function fill(patch: Partial<MndaValues> = {}) {
  return fillMnda(templates, { ...defaultMndaValues(EFFECTIVE_DATE), ...patch });
}

/** The document as a reader sees it, with the injected markers stripped. */
function plain(markdown: string): string {
  return markdown.replace(/<\/?span[^>]*>/g, "");
}

function line(markdown: string, startsWith: string): string {
  const found = markdown
    .split("\n")
    .find((candidate) => candidate.startsWith(startsWith));
  if (!found) throw new Error(`No line starting with ${startsWith}`);
  return plain(found);
}

describe("template coverage", () => {
  it("fills every anchor in both templates", () => {
    const result = fill({ governingLaw: "Delaware", jurisdiction: "New Castle, DE" });

    expect(result.warnings).toEqual([]);
    expect(result.standardTerms).not.toContain("coverpage_link");
  });

  it("leaves no bracketed placeholder behind on the cover page", () => {
    const result = fill({ governingLaw: "Delaware", jurisdiction: "New Castle, DE" });

    // Markdown link labels such as [CC BY 4.0] are not placeholders; task list
    // markers are matched separately below.
    const placeholders = (plain(result.coverPage).match(/\[[^\]]*\]/g) ?? [])
      .filter((token) => !/^\[[ x]\]$/.test(token))
      .filter((token) => !result.coverPage.includes(`${token}(`));

    expect(placeholders).toEqual([]);
  });

  it("reports a warning instead of silently skipping a missing anchor", () => {
    const damaged: MndaTemplates = {
      coverPage: templates.coverPage.replace("[Today\u2019s date]", "(removed)"),
      standardTerms: templates.standardTerms,
    };

    const result = fillMnda(damaged, defaultMndaValues(EFFECTIVE_DATE));

    expect(result.warnings).toContain("cover page Effective Date placeholder");
  });
});

describe("user input is inert", () => {
  // Regression: a pipe split the signature-table cell, pushing Party 1's
  // overflow into Party 2's column and dropping Party 2's own value.
  it("keeps a pipe inside one table cell", () => {
    const result = fill({
      party1: { ...defaultMndaValues().party1, company: "Acme | Holdings" },
      party2: { ...defaultMndaValues().party2, company: "Globex LLC" },
    });

    const row = line(result.coverPage, "| Company");

    expect(row.split("|")).toHaveLength(5);
    expect(row).toContain("Acme &#124; Holdings");
    expect(row).toContain("Globex LLC");
  });

  // Regression: markdown in a field became emphasis, or a live link.
  it("prints markdown punctuation literally", () => {
    const result = fill({ purpose: "*emphasis* and _under_ and `code`" });

    expect(result.coverPage).not.toContain("*emphasis*");
    expect(result.coverPage).toContain("&#42;emphasis&#42;");
    expect(result.coverPage).toContain("&#95;under&#95;");
    expect(result.coverPage).toContain("&#96;code&#96;");
  });

  it("neutralises a javascript: link typed into a field", () => {
    const result = fill({ purpose: "[click](javascript:alert(1))" });

    expect(result.coverPage).not.toContain("[click](");
    expect(result.coverPage).toContain("&#91;click&#93;");
  });

  it("escapes HTML so a typed tag cannot become markup", () => {
    const result = fill({ purpose: "<script>alert(1)</script>" });

    expect(result.coverPage).toContain("&lt;script&gt;");
    expect(result.coverPage).not.toContain("<script>");
  });

  it("keeps a multi-line address inside its cell", () => {
    const result = fill({
      party2: {
        ...defaultMndaValues().party2,
        noticeAddress: "1 Globex Way\nSpringfield, IL",
      },
    });

    const row = line(result.coverPage, "| Notice Address");

    expect(row).toContain("1 Globex Way<br />Springfield, IL");
    expect(row.split("|")).toHaveLength(5);
  });
});

describe("cover page choices", () => {
  it("ticks the fixed term and sets its length", () => {
    const result = fill({ termKind: "expires", termYears: 5 });
    const boxes = plain(result.coverPage)
      .split("\n")
      .filter((candidate) => /^\s*-\s*\[/.test(candidate));

    expect(boxes[0]).toContain("[x]");
    expect(boxes[0]).toContain("Expires 5 years from Effective Date.");
    expect(boxes[1]).toContain("[ ]");
  });

  it("ticks the open-ended term instead", () => {
    const result = fill({ termKind: "until-terminated" });
    const boxes = plain(result.coverPage)
      .split("\n")
      .filter((candidate) => /^\s*-\s*\[/.test(candidate));

    expect(boxes[0]).toContain("[ ]");
    expect(boxes[1]).toContain("[x]");
  });

  it("ticks perpetual confidentiality instead of a fixed term", () => {
    const result = fill({ confidentialityTermKind: "perpetuity" });
    const boxes = plain(result.coverPage)
      .split("\n")
      .filter((candidate) => /^\s*-\s*\[/.test(candidate));

    expect(boxes[2]).toContain("[ ]");
    expect(boxes[3]).toContain("[x]");
    expect(boxes[3]).toContain("In perpetuity.");
  });

  it("records the absence of modifications as an answer", () => {
    const result = fill({ modifications: "" });

    expect(result.coverPage).toContain("None.");
    expect(result.coverPage).not.toContain("List any modifications");
  });

  it("formats signature dates and leaves the signature line blank", () => {
    const result = fill({
      party1: { ...defaultMndaValues().party1, signatureDate: "2027-03-02" },
    });

    expect(line(result.coverPage, "| Date")).toContain("March 2, 2027");
    expect(line(result.coverPage, "| Signature")).toBe("| Signature | | |");
  });

  it("marks fields the user has not filled in as pending", () => {
    const result = fill({ governingLaw: "", jurisdiction: "" });

    expect(result.coverPage).toContain("pending-value");
    expect(plain(result.coverPage)).toContain("Governing Law: [Fill in state]");
  });
});

describe("standard terms read as an agreement", () => {
  it("names the governing state without mangling the clause", () => {
    const result = fill({ governingLaw: "Delaware", jurisdiction: "New Castle, DE" });
    const section9 = line(result.standardTerms, "9.");

    expect(section9).toContain("the laws of the State of Delaware");
    expect(section9).toContain("provisions of such State");
    expect(section9).toContain("courts located in New Castle, DE");
    expect(section9).toContain("jurisdiction of such courts");
  });

  // Regression: "the laws of the State of District of Columbia".
  it("does not call the District of Columbia a State", () => {
    const result = fill({
      governingLaw: "District of Columbia",
      jurisdiction: "Washington, DC",
    });
    const section9 = line(result.standardTerms, "9.");

    expect(result.warnings).toEqual([]);
    expect(section9).toContain("the laws of the District of Columbia");
    expect(section9).toContain("provisions of such District");
    expect(section9).not.toContain("State of District of Columbia");
  });

  it("restates the dates and terms agreed on the cover page", () => {
    const result = fill({ termKind: "expires", termYears: 2 });
    const section5 = line(result.standardTerms, "5.");

    expect(section5).toContain("Effective Date (January 15, 2027)");
    expect(section5).toContain("MNDA Term (2 years from the Effective Date)");
  });

  // Regression: section 5 implied trade secrets lost protection after N years,
  // contradicting the carve-out the cover page states.
  it("keeps the trade secret carve-out with the confidentiality term", () => {
    const section5 = line(fill({ confidentialityYears: 3 }).standardTerms, "5.");

    expect(section5).toContain("3 years from the Effective Date");
    expect(section5).toContain("subject to the trade secret exception");
  });

  it("states perpetual confidentiality without a carve-out", () => {
    const section5 = line(
      fill({ confidentialityTermKind: "perpetuity" }).standardTerms,
      "5.",
    );

    expect(section5).toContain("Term of Confidentiality (in perpetuity)");
    expect(section5).not.toContain("trade secret exception");
  });

  it("keeps the Purpose grammatical where it is referenced", () => {
    const result = fill({ purpose: "Evaluating a possible acquisition." });

    expect(line(result.standardTerms, "1.")).toContain(
      "in connection with the Purpose (Evaluating a possible acquisition)",
    );
  });
});
