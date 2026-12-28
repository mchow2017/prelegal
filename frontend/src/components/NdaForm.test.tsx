/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NdaForm } from "./NdaForm";
import { defaultMndaValues, type MndaValues } from "@/lib/mnda";

afterEach(cleanup);

/**
 * Renders the form against real state, so a patch sent by the component is
 * applied the way NdaCreator applies it and the next render sees the result.
 */
function renderForm(initial: Partial<MndaValues> = {}) {
  const values: MndaValues = { ...defaultMndaValues("2027-01-15"), ...initial };
  const state = { current: values };
  const onChange = vi.fn((patch: Partial<MndaValues>) => {
    state.current = { ...state.current, ...patch };
    rerender();
  });
  const onPartyChange = vi.fn();

  const view = render(
    <NdaForm
      values={state.current}
      onChange={onChange}
      onPartyChange={onPartyChange}
    />,
  );
  function rerender() {
    view.rerender(
      <NdaForm
        values={state.current}
        onChange={onChange}
        onPartyChange={onPartyChange}
      />,
    );
  }

  return { state, onChange, onPartyChange };
}

describe("year fields", () => {
  // Regression: the value was clamped on every keystroke, so clearing the
  // field snapped it back to 1 and typing "5" produced a 15 year NDA.
  it("lets a year be cleared and retyped", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();
    const years = screen.getByLabelText("Years until the MNDA expires");

    await user.clear(years);
    await user.type(years, "5");
    await user.tab();

    expect(state.current.termYears).toBe(5);
    expect((years as HTMLInputElement).value).toBe("5");
  });

  it("accepts a two digit term", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();
    const years = screen.getByLabelText("Years of confidentiality");

    await user.clear(years);
    await user.type(years, "10");
    await user.tab();

    expect(state.current.confidentialityYears).toBe(10);
  });

  it("restores the previous value when the field is left empty", async () => {
    const user = userEvent.setup();
    const { state } = renderForm({ termYears: 4 });
    const years = screen.getByLabelText("Years until the MNDA expires");

    await user.clear(years);
    await user.tab();

    expect(state.current.termYears).toBe(4);
    expect((years as HTMLInputElement).value).toBe("4");
  });

  it("clamps an out of range term on blur", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();
    const years = screen.getByLabelText("Years until the MNDA expires");

    await user.clear(years);
    await user.type(years, "250");
    await user.tab();

    expect(state.current.termYears).toBe(99);
  });

  it("disables the year box while the other option is selected", () => {
    renderForm({ termKind: "until-terminated" });

    const years = screen.getByLabelText(
      "Years until the MNDA expires",
    ) as HTMLInputElement;

    expect(years.disabled).toBe(true);
  });
});

describe("term choices", () => {
  it("switches the MNDA term to open ended", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();

    await user.click(screen.getByLabelText("Continues until terminated"));

    expect(state.current.termKind).toBe("until-terminated");
  });

  it("switches confidentiality to perpetual", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();

    await user.click(screen.getByLabelText("In perpetuity"));

    expect(state.current.confidentialityTermKind).toBe("perpetuity");
  });
});

describe("form wiring", () => {
  it("offers every state and DC as governing law", async () => {
    const user = userEvent.setup();
    const { state } = renderForm();

    await user.selectOptions(
      screen.getByLabelText("Governing law"),
      "District of Columbia",
    );

    expect(state.current.governingLaw).toBe("District of Columbia");
  });

  it("describes the jurisdiction field to assistive technology", () => {
    renderForm();
    const jurisdiction = screen.getByLabelText("Jurisdiction");
    const describedBy = jurisdiction.getAttribute("aria-describedby");

    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy!)?.textContent).toContain(
      "enter the place only",
    );
  });

  it("sends each party's details to the right party", async () => {
    const user = userEvent.setup();
    const { onPartyChange } = renderForm();

    await user.type(screen.getAllByLabelText("Company")[1], "G");

    expect(onPartyChange).toHaveBeenCalledWith("party2", { company: "G" });
  });
});
