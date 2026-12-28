/**
 * Substitutes a user's answers into the Common Paper Mutual NDA templates.
 *
 * The templates in `templates/` are unmodified upstream copies, so this module
 * is written against their exact wording. Two mechanisms are used:
 *
 *  - The **cover page** carries bracketed placeholders (`[Today's date]`),
 *    task-list choices (`- [x] Expires ...`) and an empty signature table.
 *  - The **standard terms** reference the cover page through
 *    `<span class="coverpage_link">Effective Date</span>` anchors.
 *
 * Every edit is anchored to a literal string from the template and reports a
 * warning when that anchor is missing, so an upstream template change surfaces
 * as a visible notice instead of a silently half-filled agreement.
 *
 * Pure string work only: this runs on the server for the first paint and in
 * the browser on every keystroke.
 */

import {
  describeConfidentialityTerm,
  describeMndaTerm,
  formatLongDate,
  formatYears,
  type MndaValues,
  type PartyDetails,
} from "./mnda";

/** Raw markdown of the two files that make up the agreement. */
export interface MndaTemplates {
  coverPage: string;
  standardTerms: string;
}

/** A completed agreement, still as markdown, plus anything that went wrong. */
export interface FilledMnda {
  coverPage: string;
  standardTerms: string;
  /** Template anchors that could not be found; empty in the normal case. */
  warnings: string[];
}

const RIGHT_SINGLE_QUOTE = "\u2019";
const LEFT_DOUBLE_QUOTE = "\u201C";
const RIGHT_DOUBLE_QUOTE = "\u201D";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Markdown punctuation is replaced with numeric character references so the
 * user's text is printed literally rather than parsed. Two reasons:
 *
 *  - `|` would otherwise split a signature-table cell, silently moving one
 *    party's details into the other party's column ("Acme | Holdings").
 *  - `*`, `_`, `~`, backticks and `[...](...)` would otherwise turn an
 *    agreement term into emphasis, code or a link -- including a live
 *    `javascript:` link.
 *
 * Entities are used rather than backslash escapes because this text is
 * injected inside inline HTML, where backslash escaping does not apply.
 */
const MARKDOWN_PUNCTUATION = /[\\`*_[\]~|]/g;

function escapeMarkdown(value: string): string {
  return value.replace(
    MARKDOWN_PUNCTUATION,
    (char) => `&#${char.charCodeAt(0)};`,
  );
}

/**
 * A user-supplied value, ready to drop into markdown: inert as both HTML and
 * markdown, with hard newlines turned into breaks so a multi-line answer
 * cannot break a table row or end a paragraph early.
 */
function inlineValue(raw: string): string {
  return escapeMarkdown(escapeHtml(raw.trim())).replace(/\r?\n/g, "<br />");
}

/** Marks a supplied value, so the preview can highlight what the user filled in. */
function filled(raw: string): string {
  return `<span class="filled-value">${inlineValue(raw)}</span>`;
}

/** Marks a value the user has not supplied yet, keeping the document readable. */
function pending(label: string): string {
  return `<span class="pending-value">[${escapeHtml(label)}]</span>`;
}

/** `filled` when the value is present, `pending` when it is still blank. */
function valueOrPending(raw: string, label: string): string {
  return raw.trim() ? filled(raw) : pending(label);
}

/** Collects edits so one missing anchor does not abort the rest of the fill. */
class Editor {
  private text: string;
  readonly warnings: string[] = [];

  constructor(text: string) {
    this.text = text;
  }

  /** Replaces the first occurrence of `find`, warning when it is absent. */
  replace(find: string, replacement: string, anchor: string): this {
    const at = this.text.indexOf(find);
    if (at === -1) {
      this.warnings.push(anchor);
      return this;
    }
    this.text =
      this.text.slice(0, at) + replacement + this.text.slice(at + find.length);
    return this;
  }

  /** Replaces every occurrence of `find`, warning when there are none. */
  replaceAll(find: string, replacement: string, anchor: string): this {
    if (!this.text.includes(find)) {
      this.warnings.push(anchor);
      return this;
    }
    this.text = this.text.split(find).join(replacement);
    return this;
  }

  /**
   * Applies `edit` to each line. `edit` returns `null` for a line it does not
   * target, and the rewritten line otherwise. Warns when fewer than `expected`
   * lines matched -- matched, not changed: a line that is already correct
   * (a box that is ticked and stays ticked) still proves the anchor is there.
   */
  editLines(
    edit: (line: string) => string | null,
    anchor: string,
    expected = 1,
  ): this {
    const lines = this.text.split("\n");
    let matched = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const next = edit(lines[i]);
      if (next === null) continue;
      lines[i] = next;
      matched += 1;
    }
    if (matched < expected) this.warnings.push(anchor);
    this.text = lines.join("\n");
    return this;
  }

  value(): string {
    return this.text;
  }
}

/**
 * Ticks the `selectedIndex`-th task-list box under `### heading` and clears the
 * others, which is how the cover page records its either/or choices.
 */
function selectChecklistOption(
  editor: Editor,
  heading: string,
  selectedIndex: number,
): void {
  let inSection = false;
  let seen = 0;
  editor.editLines(
    (line) => {
      if (line.startsWith("### ")) {
        inSection = line.slice(4).trim() === heading;
        return null;
      }
      if (!inSection) return null;
      const match = /^(\s*[-*]\s*)\[[ xX]\](.*)$/.exec(line);
      if (!match) return null;
      const mark = seen === selectedIndex ? "x" : " ";
      seen += 1;
      return `${match[1]}[${mark}]${match[2]}`;
    },
    `checklist under "${heading}"`,
    // Both boxes must be present: with only one, selecting the other option
    // would tick nothing at all.
    2,
  );
}

/**
 * Fills the two right-hand cells of the signature-table row whose label starts
 * with `rowLabel`, taking each party's value through `pick`. Blank values stay
 * blank: those lines are meant to be completed by hand when signing.
 */
function fillSignatureRow(
  editor: Editor,
  rowLabel: string,
  values: MndaValues,
  pick: (party: PartyDetails) => string,
): void {
  const cell = (party: PartyDetails, fallback: string): string => {
    const value = pick(party).trim();
    return value ? ` ${filled(value)} ` : fallback;
  };
  editor.editLines(
    (line) => {
      if (!line.startsWith(`| ${rowLabel}`)) return null;
      const cells = line.split("|");
      // ["", " <label> ", " ", " ", ""] for a three-column row.
      if (cells.length < 5) return null;
      cells[2] = cell(values.party1, cells[2]);
      cells[3] = cell(values.party2, cells[3]);
      return cells.join("|");
    },
    `signature row "${rowLabel}"`,
    1,
  );
}

function fillCoverPage(template: string, values: MndaValues): Editor {
  const editor = new Editor(template);
  const effectiveDate = formatLongDate(values.effectiveDate);

  // Purpose: the whole bracketed suggestion is the field.
  editor.replace(
    "[Evaluating whether to enter into a business relationship with the other party.]",
    valueOrPending(values.purpose, "Purpose"),
    "cover page Purpose placeholder",
  );

  // Effective Date.
  editor.replace(
    `[Today${RIGHT_SINGLE_QUOTE}s date]`,
    valueOrPending(effectiveDate, "Effective Date"),
    "cover page Effective Date placeholder",
  );

  // MNDA Term: tick the chosen option and set its length.
  editor.replace(
    "Expires [1 year(s)] from Effective Date.",
    `Expires ${
      values.termKind === "expires"
        ? filled(formatYears(values.termYears))
        : "1 year"
    } from Effective Date.`,
    "cover page MNDA Term length",
  );
  selectChecklistOption(
    editor,
    "MNDA Term",
    values.termKind === "expires" ? 0 : 1,
  );

  // Term of Confidentiality: same shape as the MNDA Term.
  editor.replace(
    "[1 year(s)] from Effective Date, but in the case of trade secrets",
    `${
      values.confidentialityTermKind === "years"
        ? filled(formatYears(values.confidentialityYears))
        : "1 year"
    } from Effective Date, but in the case of trade secrets`,
    "cover page Term of Confidentiality length",
  );
  selectChecklistOption(
    editor,
    "Term of Confidentiality",
    values.confidentialityTermKind === "years" ? 0 : 1,
  );

  // Governing law and jurisdiction.
  editor.replace(
    "Governing Law: [Fill in state]",
    `Governing Law: ${valueOrPending(values.governingLaw, "Fill in state")}`,
    "cover page Governing Law placeholder",
  );
  editor.replace(
    `Jurisdiction: [Fill in city or county and state, i.e. ${LEFT_DOUBLE_QUOTE}courts located in New Castle, DE${RIGHT_DOUBLE_QUOTE}]`,
    `Jurisdiction: ${valueOrPending(values.jurisdiction, "Fill in city or county and state")}`,
    "cover page Jurisdiction placeholder",
  );

  // Modifications: the template's prompt line becomes the answer.
  editor.replace(
    "List any modifications to the MNDA",
    values.modifications.trim() ? filled(values.modifications) : "None.",
    "cover page MNDA Modifications prompt",
  );

  // Signature block. The Signature row is left untouched, to be signed.
  fillSignatureRow(editor, "Print Name", values, (party) => party.printName);
  fillSignatureRow(editor, "Title", values, (party) => party.title);
  fillSignatureRow(editor, "Company", values, (party) => party.company);
  fillSignatureRow(
    editor,
    "Notice Address",
    values,
    (party) => party.noticeAddress,
  );
  fillSignatureRow(editor, "Date", values, (party) =>
    formatLongDate(party.signatureDate),
  );

  return editor;
}

/** Builds the `<span class="coverpage_link">…</span>` anchor for a field. */
function anchorFor(field: string): string {
  return `<span class="coverpage_link">${field}</span>`;
}

/**
 * Fills the governing-law clause of section 9.
 *
 * The clause reads "the laws of the State of <Governing Law> ... provisions of
 * such <Governing Law>". Substituting a value into the second anchor would
 * give "of such Delaware", and the District of Columbia is not a State at all,
 * so the surrounding words are rewritten rather than the anchor alone.
 */
function fillGoverningLaw(editor: Editor, values: MndaValues): void {
  const governingLaw = values.governingLaw.trim();

  if (governingLaw === "District of Columbia") {
    editor.replace(
      `the laws of the State of ${anchorFor("Governing Law")}`,
      `the laws of the ${filled(governingLaw)}`,
      "standard terms District of Columbia phrasing",
    );
    editor.replaceAll(
      `such ${anchorFor("Governing Law")}`,
      "such District",
      'standard terms "such Governing Law" (District of Columbia)',
    );
    return;
  }

  editor.replaceAll(
    `such ${anchorFor("Governing Law")}`,
    "such State",
    'standard terms "such Governing Law"',
  );
  editor.replaceAll(
    anchorFor("Governing Law"),
    valueOrPending(governingLaw, "Governing Law"),
    "standard terms Governing Law anchor",
  );
}

function fillStandardTerms(template: string, values: MndaValues): Editor {
  const editor = new Editor(template);

  fillGoverningLaw(editor, values);

  // "of such Jurisdiction" would not be grammatical once a place name is
  // substituted, so the phrase is rewritten before the anchor is replaced.
  editor.replaceAll(
    `such ${anchorFor("Jurisdiction")}`,
    "such courts",
    'standard terms "such Jurisdiction"',
  );

  // Plain substitution: a place name reads correctly inline.
  editor.replaceAll(
    anchorFor("Jurisdiction"),
    valueOrPending(values.jurisdiction, "Jurisdiction"),
    "standard terms Jurisdiction anchor",
  );

  // Defined terms: keep the capitalised term and append the agreed value, so
  // the sentence stays grammatical and the reader still sees what was chosen.
  editor.replaceAll(
    anchorFor("Purpose"),
    `Purpose (${valueOrPending(values.purpose.replace(/\.\s*$/, ""), "Purpose")})`,
    "standard terms Purpose anchor",
  );
  editor.replaceAll(
    anchorFor("Effective Date"),
    `Effective Date (${valueOrPending(formatLongDate(values.effectiveDate), "Effective Date")})`,
    "standard terms Effective Date anchor",
  );
  editor.replaceAll(
    anchorFor("MNDA Term"),
    `MNDA Term (${filled(describeMndaTerm(values))})`,
    "standard terms MNDA Term anchor",
  );
  editor.replaceAll(
    anchorFor("Term of Confidentiality"),
    `Term of Confidentiality (${filled(describeConfidentialityTerm(values))})`,
    "standard terms Term of Confidentiality anchor",
  );

  return editor;
}

/** Produces the completed agreement from the templates and the user's answers. */
export function fillMnda(
  templates: MndaTemplates,
  values: MndaValues,
): FilledMnda {
  const cover = fillCoverPage(templates.coverPage, values);
  const terms = fillStandardTerms(templates.standardTerms, values);
  return {
    coverPage: cover.value(),
    standardTerms: terms.value(),
    warnings: [...cover.warnings, ...terms.warnings],
  };
}
