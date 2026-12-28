/**
 * Domain model for the Common Paper Mutual NDA (Version 1.0 cover page +
 * Version 1.1 standard terms), as published in this repository's `templates/`
 * directory. Everything here is pure data and formatting: no React, no `fs`,
 * so it runs unchanged on the server and in the browser.
 */

/** How the MNDA itself ends. Mirrors the cover page's "MNDA Term" choice. */
export type MndaTermKind = "expires" | "until-terminated";

/** How long confidentiality survives. Mirrors "Term of Confidentiality". */
export type ConfidentialityTermKind = "years" | "perpetuity";

/** One signatory's details, as collected by the cover page signature block. */
export interface PartyDetails {
  company: string;
  printName: string;
  title: string;
  /** Email or postal address; the cover page accepts either. */
  noticeAddress: string;
  /** ISO `yyyy-mm-dd`, or "" to leave the date blank for wet signing. */
  signatureDate: string;
}

/** Every value a user supplies to produce a completed MNDA. */
export interface MndaValues {
  purpose: string;
  /** ISO `yyyy-mm-dd`. */
  effectiveDate: string;
  termKind: MndaTermKind;
  termYears: number;
  confidentialityTermKind: ConfidentialityTermKind;
  confidentialityYears: number;
  /** US state whose law governs, e.g. "Delaware". */
  governingLaw: string;
  /** Where suits must be brought, e.g. "New Castle, DE". */
  jurisdiction: string;
  /** Free-text changes to the standard terms; empty means none. */
  modifications: string;
  party1: PartyDetails;
  party2: PartyDetails;
}

const emptyParty = (): PartyDetails => ({
  company: "",
  printName: "",
  title: "",
  noticeAddress: "",
  signatureDate: "",
});

/**
 * Today as ISO `yyyy-mm-dd` in the *calling runtime's* time zone. Called on
 * the server for the first paint and again in the browser after mount, where
 * the user's own time zone is finally known (see NdaCreator).
 */
export function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/**
 * Starting point for the form: Common Paper's own defaults where the template
 * suggests one, blank where the user must decide.
 */
export function defaultMndaValues(effectiveDate = todayIso()): MndaValues {
  return {
    purpose:
      "Evaluating whether to enter into a business relationship with the other party.",
    effectiveDate,
    termKind: "expires",
    termYears: 1,
    confidentialityTermKind: "years",
    confidentialityYears: 1,
    governingLaw: "",
    jurisdiction: "",
    modifications: "",
    party1: emptyParty(),
    party2: emptyParty(),
  };
}

/** `2026-01-05` -> `January 5, 2026`. Formatted in UTC so the day never slips. */
export function formatLongDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** `1` -> `1 year`, `3` -> `3 years`. Replaces the template's "year(s)". */
export function formatYears(years: number): string {
  const whole = Number.isFinite(years) ? Math.max(1, Math.round(years)) : 1;
  return `${whole} ${whole === 1 ? "year" : "years"}`;
}

/**
 * The MNDA Term as a sentence fragment. Worded to sit inside the standard
 * terms' "at the end of the MNDA Term (...)" cross-reference without repeating
 * the verb that already precedes it.
 */
export function describeMndaTerm(values: MndaValues): string {
  return values.termKind === "expires"
    ? `${formatYears(values.termYears)} from the Effective Date`
    : "continues until terminated in accordance with the terms of the MNDA";
}

/**
 * The Term of Confidentiality as a sentence fragment.
 *
 * The fixed-term option keeps a pointer to the cover page's trade-secret
 * carve-out: without it, section 5 of the standard terms would read as though
 * trade-secret protection also ended after N years, contradicting the cover
 * page it is supposed to restate.
 */
export function describeConfidentialityTerm(values: MndaValues): string {
  return values.confidentialityTermKind === "years"
    ? `${formatYears(values.confidentialityYears)} from the Effective Date, subject to the trade secret exception on the Cover Page`
    : "in perpetuity";
}

/**
 * Fields a document cannot sensibly be downloaded without. Used to warn rather
 * than to block: a prototype should still render a partly filled draft.
 */
export function missingRequiredFields(values: MndaValues): string[] {
  const missing: string[] = [];
  if (!values.purpose.trim()) missing.push("Purpose");
  if (!values.effectiveDate) missing.push("Effective Date");
  if (!values.governingLaw.trim()) missing.push("Governing Law");
  if (!values.jurisdiction.trim()) missing.push("Jurisdiction");
  if (!values.party1.company.trim()) missing.push("Party 1 company");
  if (!values.party2.company.trim()) missing.push("Party 2 company");
  return missing;
}

/** US states and DC, for the Governing Law selector. */
export const US_STATES = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
  "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia",
  "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
  "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota",
  "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire",
  "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota",
  "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
  "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
  "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
] as const;
