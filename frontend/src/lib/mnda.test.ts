import { describe, expect, it } from "vitest";

import {
  defaultMndaValues,
  describeConfidentialityTerm,
  describeMndaTerm,
  formatLongDate,
  formatYears,
  missingRequiredFields,
  todayIso,
  US_STATES,
} from "./mnda";

describe("formatLongDate", () => {
  it("formats an ISO date for the document", () => {
    expect(formatLongDate("2027-01-15")).toBe("January 15, 2027");
  });

  // Formatting in local time would show the 31st as the 30th west of UTC.
  it("does not shift the day across time zones", () => {
    expect(formatLongDate("2027-12-31")).toBe("December 31, 2027");
    expect(formatLongDate("2027-01-01")).toBe("January 1, 2027");
  });

  it("returns nothing for an incomplete or invalid date", () => {
    expect(formatLongDate("")).toBe("");
    expect(formatLongDate("2027-01")).toBe("");
    expect(formatLongDate("2027-13-45")).toBe("");
  });
});

describe("formatYears", () => {
  it("agrees in number", () => {
    expect(formatYears(1)).toBe("1 year");
    expect(formatYears(2)).toBe("2 years");
  });

  it("never produces a term below one year", () => {
    expect(formatYears(0)).toBe("1 year");
    expect(formatYears(-5)).toBe("1 year");
    expect(formatYears(Number.NaN)).toBe("1 year");
  });
});

describe("term descriptions", () => {
  const values = defaultMndaValues("2027-01-15");

  it("describes a fixed term without repeating the verb before it", () => {
    expect(describeMndaTerm({ ...values, termKind: "expires", termYears: 2 })).toBe(
      "2 years from the Effective Date",
    );
  });

  it("describes an open-ended term", () => {
    expect(describeMndaTerm({ ...values, termKind: "until-terminated" })).toContain(
      "continues until terminated",
    );
  });

  // The cover page carves trade secrets out of the fixed term; dropping that
  // from the standard terms would make the two parts contradict each other.
  it("keeps the trade secret carve-out in a fixed confidentiality term", () => {
    expect(
      describeConfidentialityTerm({ ...values, confidentialityYears: 3 }),
    ).toBe(
      "3 years from the Effective Date, subject to the trade secret exception on the Cover Page",
    );
  });

  it("needs no carve-out when confidentiality is perpetual", () => {
    expect(
      describeConfidentialityTerm({
        ...values,
        confidentialityTermKind: "perpetuity",
      }),
    ).toBe("in perpetuity");
  });
});

describe("missingRequiredFields", () => {
  it("lists what still has to be answered", () => {
    expect(missingRequiredFields(defaultMndaValues("2027-01-15"))).toEqual([
      "Governing Law",
      "Jurisdiction",
      "Party 1 company",
      "Party 2 company",
    ]);
  });

  it("treats whitespace as unanswered", () => {
    const values = defaultMndaValues("2027-01-15");

    expect(
      missingRequiredFields({ ...values, governingLaw: "   " }),
    ).toContain("Governing Law");
  });

  it("is empty once every required field is answered", () => {
    const values = defaultMndaValues("2027-01-15");

    expect(
      missingRequiredFields({
        ...values,
        governingLaw: "Delaware",
        jurisdiction: "New Castle, DE",
        party1: { ...values.party1, company: "Acme" },
        party2: { ...values.party2, company: "Globex" },
      }),
    ).toEqual([]);
  });
});

describe("defaults", () => {
  it("starts from Common Paper's suggested purpose and a one year term", () => {
    const values = defaultMndaValues("2027-01-15");

    expect(values.effectiveDate).toBe("2027-01-15");
    expect(values.purpose).toContain("Evaluating whether to enter into");
    expect(values.termKind).toBe("expires");
    expect(values.termYears).toBe(1);
    expect(values.confidentialityTermKind).toBe("years");
  });

  it("defaults the effective date to today", () => {
    expect(defaultMndaValues().effectiveDate).toBe(todayIso());
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("US_STATES", () => {
  it("covers the states and DC", () => {
    expect(US_STATES).toHaveLength(51);
    expect(US_STATES).toContain("District of Columbia");
    expect(new Set(US_STATES).size).toBe(US_STATES.length);
  });
});
