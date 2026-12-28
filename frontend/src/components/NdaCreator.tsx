"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { NdaDocument } from "@/components/NdaDocument";
import { NdaForm } from "@/components/NdaForm";
import { fillMnda, type MndaTemplates } from "@/lib/fill";
import {
  defaultMndaValues,
  missingRequiredFields,
  todayIso,
  type MndaValues,
  type PartyDetails,
} from "@/lib/mnda";

interface NdaCreatorProps {
  templates: MndaTemplates;
  /** Today's date, resolved on the server so the first paint matches. */
  today: string;
}

export function NdaCreator({ templates, today }: NdaCreatorProps) {
  const [values, setValues] = useState<MndaValues>(() =>
    defaultMndaValues(today),
  );

  /*
   * `today` is the server's date, which is a day out for a user whose time
   * zone has already rolled over. Once mounted, the browser's own date is
   * known, so correct the default before anyone has had a chance to edit it.
   */
  useEffect(() => {
    const browserToday = todayIso();
    setValues((current) =>
      current.effectiveDate === browserToday
        ? current
        : { ...current, effectiveDate: browserToday },
    );
    // Deliberately mount-only: later edits belong to the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateValues = useCallback((patch: Partial<MndaValues>) => {
    setValues((current) => ({ ...current, ...patch }));
  }, []);

  const updateParty = useCallback(
    (party: "party1" | "party2", patch: Partial<PartyDetails>) => {
      setValues((current) => ({
        ...current,
        [party]: { ...current[party], ...patch },
      }));
    },
    [],
  );

  const agreement = useMemo(
    () => fillMnda(templates, values),
    [templates, values],
  );
  const missing = missingRequiredFields(values);

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__titles">
          <h1>Mutual NDA creator</h1>
          <p>
            Built on the{" "}
            <a
              href="https://commonpaper.com/standards/mutual-nda/1.0"
              target="_blank"
              rel="noreferrer"
            >
              Common Paper Mutual NDA
            </a>
            , free to use under CC BY 4.0.
          </p>
        </div>
        <div className="app-header__actions">
          {/* Always mounted so a screen reader announces later changes. */}
          <p className="missing" role="status">
            {missing.length > 0 ? `Still to fill in: ${missing.join(", ")}` : ""}
          </p>
          <button
            type="button"
            className="download"
            onClick={() => window.print()}
          >
            Download PDF
          </button>
        </div>
      </header>

      {agreement.warnings.length > 0 && (
        <p className="warning" role="alert">
          Some parts of the template could not be filled in automatically (
          {agreement.warnings.join("; ")}). The agreement templates may have
          changed; the document below may be incomplete.
        </p>
      )}

      <main className="panes">
        <section className="pane pane--form" aria-label="Agreement details">
          <NdaForm
            values={values}
            onChange={updateValues}
            onPartyChange={updateParty}
          />
        </section>
        <section className="pane pane--preview" aria-label="Document preview">
          <NdaDocument agreement={agreement} />
        </section>
      </main>
    </div>
  );
}
