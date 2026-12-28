"use client";

import { useState } from "react";

import { US_STATES, type MndaValues, type PartyDetails } from "@/lib/mnda";

interface NdaFormProps {
  values: MndaValues;
  onChange: (patch: Partial<MndaValues>) => void;
  onPartyChange: (
    party: "party1" | "party2",
    patch: Partial<PartyDetails>,
  ) => void;
}

const MIN_YEARS = 1;
const MAX_YEARS = 99;

export function NdaForm({ values, onChange, onPartyChange }: NdaFormProps) {
  return (
    <form className="form" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="field-group">
        <legend>Agreement basics</legend>

        <div className="field">
          <label htmlFor="purpose">Purpose</label>
          <p className="hint" id="purpose-hint">
            How the confidential information may be used.
          </p>
          <textarea
            id="purpose"
            aria-describedby="purpose-hint"
            rows={3}
            value={values.purpose}
            onChange={(event) => onChange({ purpose: event.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor="effective-date">Effective date</label>
          <input
            id="effective-date"
            type="date"
            value={values.effectiveDate}
            onChange={(event) =>
              onChange({ effectiveDate: event.target.value })
            }
          />
        </div>
      </fieldset>

      <fieldset className="field-group">
        <legend>How long it lasts</legend>

        <div className="field">
          <span className="label-text" id="mnda-term-label">
            MNDA term
          </span>
          <p className="hint" id="mnda-term-hint">
            The length of the agreement itself.
          </p>
          <div
            className="choices"
            role="radiogroup"
            aria-labelledby="mnda-term-label"
            aria-describedby="mnda-term-hint"
          >
            <div className="choice">
              <input
                type="radio"
                id="mnda-term-expires"
                name="mnda-term"
                value="expires"
                aria-label="Expires a set number of years from the effective date"
                checked={values.termKind === "expires"}
                onChange={() => onChange({ termKind: "expires" })}
              />
              <label htmlFor="mnda-term-expires">Expires</label>
              <YearsInput
                id="mnda-term-years"
                label="Years until the MNDA expires"
                value={values.termYears}
                disabled={values.termKind !== "expires"}
                onCommit={(termYears) => onChange({ termYears })}
              />
              <span>year(s) from the effective date</span>
            </div>
            <div className="choice">
              <input
                type="radio"
                id="mnda-term-open"
                name="mnda-term"
                value="until-terminated"
                checked={values.termKind === "until-terminated"}
                onChange={() => onChange({ termKind: "until-terminated" })}
              />
              <label htmlFor="mnda-term-open">Continues until terminated</label>
            </div>
          </div>
        </div>

        <div className="field">
          <span className="label-text" id="confidentiality-label">
            Term of confidentiality
          </span>
          <p className="hint" id="confidentiality-hint">
            How long confidential information stays protected. Trade secrets
            stay protected for as long as they remain trade secrets.
          </p>
          <div
            className="choices"
            role="radiogroup"
            aria-labelledby="confidentiality-label"
            aria-describedby="confidentiality-hint"
          >
            <div className="choice">
              <input
                type="radio"
                id="confidentiality-years"
                name="confidentiality-term"
                value="years"
                aria-label="Protected for a set number of years from the effective date"
                checked={values.confidentialityTermKind === "years"}
                onChange={() =>
                  onChange({ confidentialityTermKind: "years" })
                }
              />
              <YearsInput
                id="confidentiality-years-count"
                label="Years of confidentiality"
                value={values.confidentialityYears}
                disabled={values.confidentialityTermKind !== "years"}
                onCommit={(confidentialityYears) =>
                  onChange({ confidentialityYears })
                }
              />
              <label htmlFor="confidentiality-years">
                year(s) from the effective date
              </label>
            </div>
            <div className="choice">
              <input
                type="radio"
                id="confidentiality-perpetuity"
                name="confidentiality-term"
                value="perpetuity"
                checked={values.confidentialityTermKind === "perpetuity"}
                onChange={() =>
                  onChange({ confidentialityTermKind: "perpetuity" })
                }
              />
              <label htmlFor="confidentiality-perpetuity">In perpetuity</label>
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset className="field-group">
        <legend>Governing law &amp; jurisdiction</legend>

        <div className="field">
          <label htmlFor="governing-law">Governing law</label>
          <p className="hint" id="governing-law-hint">
            The state whose law governs the agreement.
          </p>
          <select
            id="governing-law"
            aria-describedby="governing-law-hint"
            value={values.governingLaw}
            onChange={(event) => onChange({ governingLaw: event.target.value })}
          >
            <option value="">Select a state…</option>
            {US_STATES.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="jurisdiction">Jurisdiction</label>
          <p className="hint" id="jurisdiction-hint">
            City or county and state where suits must be brought. The agreement
            reads “courts located in …”, so enter the place only.
          </p>
          <input
            id="jurisdiction"
            aria-describedby="jurisdiction-hint"
            type="text"
            placeholder="New Castle, DE"
            value={values.jurisdiction}
            onChange={(event) => onChange({ jurisdiction: event.target.value })}
          />
        </div>
      </fieldset>

      <fieldset className="field-group">
        <legend>Modifications</legend>
        <div className="field">
          <label htmlFor="modifications">Changes to the standard terms</label>
          <p className="hint" id="modifications-hint">
            Leave blank if there are none. Anything here overrides the standard
            terms it conflicts with.
          </p>
          <textarea
            id="modifications"
            aria-describedby="modifications-hint"
            rows={3}
            value={values.modifications}
            onChange={(event) => onChange({ modifications: event.target.value })}
          />
        </div>
      </fieldset>

      <PartyFields
        heading="Party 1"
        idPrefix="party1"
        details={values.party1}
        onChange={(patch) => onPartyChange("party1", patch)}
      />
      <PartyFields
        heading="Party 2"
        idPrefix="party2"
        details={values.party2}
        onChange={(patch) => onPartyChange("party2", patch)}
      />
    </form>
  );
}

interface YearsInputProps {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  onCommit: (years: number) => void;
}

/**
 * A year count that can be edited normally.
 *
 * The committed value is always a whole number in range, but clamping every
 * keystroke would make the field impossible to edit: clearing it would snap it
 * back to 1, so typing "5" over "1" would produce 15 years. While the field
 * has focus its raw text is kept locally, and only a valid number is pushed
 * up; anything else is resolved on blur.
 */
function YearsInput({ id, label, value, disabled, onCommit }: YearsInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const clamp = (years: number): number =>
    Math.min(MAX_YEARS, Math.max(MIN_YEARS, Math.round(years)));

  return (
    <input
      id={id}
      type="number"
      className="inline-number"
      min={MIN_YEARS}
      max={MAX_YEARS}
      aria-label={label}
      disabled={disabled}
      value={draft ?? String(value)}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed) && String(clamp(parsed)) === raw) {
          onCommit(parsed);
        }
      }}
      onBlur={() => {
        const parsed = Number.parseInt(draft ?? "", 10);
        if (draft !== null) {
          onCommit(Number.isFinite(parsed) ? clamp(parsed) : value);
        }
        setDraft(null);
      }}
    />
  );
}

interface PartyFieldsProps {
  heading: string;
  idPrefix: string;
  details: PartyDetails;
  onChange: (patch: Partial<PartyDetails>) => void;
}

function PartyFields({
  heading,
  idPrefix,
  details,
  onChange,
}: PartyFieldsProps) {
  return (
    <fieldset className="field-group">
      <legend>{heading}</legend>

      <div className="field">
        <label htmlFor={`${idPrefix}-company`}>Company</label>
        <input
          id={`${idPrefix}-company`}
          type="text"
          value={details.company}
          onChange={(event) => onChange({ company: event.target.value })}
        />
      </div>

      <div className="field-row">
        <div className="field">
          <label htmlFor={`${idPrefix}-name`}>Signatory name</label>
          <input
            id={`${idPrefix}-name`}
            type="text"
            value={details.printName}
            onChange={(event) => onChange({ printName: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-title`}>Title</label>
          <input
            id={`${idPrefix}-title`}
            type="text"
            value={details.title}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-notice`}>Notice address</label>
        <p className="hint" id={`${idPrefix}-notice-hint`}>
          Email or postal address.
        </p>
        <textarea
          id={`${idPrefix}-notice`}
          aria-describedby={`${idPrefix}-notice-hint`}
          rows={2}
          value={details.noticeAddress}
          onChange={(event) => onChange({ noticeAddress: event.target.value })}
        />
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-date`}>Signature date</label>
        <p className="hint" id={`${idPrefix}-date-hint`}>
          Leave blank to date it by hand.
        </p>
        <input
          id={`${idPrefix}-date`}
          aria-describedby={`${idPrefix}-date-hint`}
          type="date"
          value={details.signatureDate}
          onChange={(event) => onChange({ signatureDate: event.target.value })}
        />
      </div>
    </fieldset>
  );
}
