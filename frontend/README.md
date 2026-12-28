# prelegal frontend

A Next.js prototype that turns the Common Paper **Mutual NDA** into a filled,
downloadable agreement (PREL-3).

The user fills in a short form, the completed agreement renders beside it as
they type, and **Download PDF** prints it through the browser.

## Running it

```bash
cd frontend
npm install
npm run dev     # http://localhost:3000
```

`npm run build && npm run start` serves the production build. Node 18.18+ is
required (Next.js 15).

## How it works

The agreement text is **not** stored in this package. It is read at request
time from the repository's `templates/` directory (the dataset curated in
PREL-2), so there is one source of truth for the wording:

| Module | Responsibility |
| --- | --- |
| `src/lib/templates.ts` | Server-only. Reads `../templates/mutual-nda*.md`. |
| `src/lib/mnda.ts` | The field model, defaults and value formatting. Pure. |
| `src/lib/fill.ts` | Substitutes answers into the template markdown. Pure. |
| `src/lib/markdown.ts` | Renders the filled markdown to HTML (GFM). |
| `src/components/NdaCreator.tsx` | Holds form state; re-fills on every keystroke. |
| `src/components/NdaForm.tsx` | The form fields. |
| `src/components/NdaDocument.tsx` | The rendered agreement. |

`fill.ts` works against the templates' exact wording in two ways:

- **Cover page** — bracketed placeholders (`[Today's date]`), task-list choices
  (`- [x] Expires …`) and the empty signature table are filled in place.
- **Standard terms** — `<span class="coverpage_link">Effective Date</span>`
  anchors are replaced with the agreed value. Defined terms keep their name and
  gain the value in parentheses ("the MNDA Term (1 year from the Effective
  Date)") so the sentences stay grammatical; `such Governing Law` becomes
  `such State` for the same reason.

Every edit is anchored to a literal string from the template. If an anchor goes
missing — because the upstream template changed — the fill reports it and the
app shows a warning banner instead of quietly producing a half-filled NDA.

Values the user supplied are highlighted on screen and print as ordinary text.
Fields left blank print as bracketed blanks to complete by hand.

## Tests

```bash
npm test            # once
npm run test:watch  # while working
npm run typecheck
```

[Vitest](https://vitest.dev). 51 tests, about two seconds. The suite runs
against the **real templates** in `templates/` rather than fixtures: the fill
rules are anchored to the templates' exact wording, so a test against a copy
would keep passing after the templates had changed underneath it.

| File | Covers |
| --- | --- |
| `src/lib/fill.test.ts` | Every anchor resolves, no placeholder survives, a missing anchor warns, user input stays inert, each either/or choice, the standard terms read as an agreement. |
| `src/lib/mnda.test.ts` | Date and year formatting, term descriptions, required-field reporting, defaults. |
| `src/lib/markdown.test.ts` | Task boxes render as glyphs, tables and inline HTML survive. |
| `src/lib/templates.test.ts` | The templates are found and still carry the anchors `fill.ts` needs. |
| `src/components/NdaForm.test.tsx` | Year fields, term choices, form wiring, hint association. |

Each bug found in review has a named regression test. All of them were checked
by reverting the fix and confirming the suite fails — a test that cannot fail
is not protection.

`.github/workflows/ci.yml` runs typecheck, tests and build on every pull
request, on Node 18.18 (the lowest supported) and 22.

## Download

"Download PDF" calls `window.print()`. The print stylesheet in
`src/app/globals.css` hides the form and header, puts the cover page and the
standard terms on separate pages, and sets letter-size margins, so
"Save as PDF" yields the complete agreement and nothing else.

## Limitations (prototype)

- Mutual NDA only; the other templates in `templates/` are not wired up yet.
- Nothing is persisted — a reload starts from the defaults.
- The signature line itself is left blank for signing; there is no e-signature flow.
- Not legal advice. The output should be reviewed before anyone signs it.
