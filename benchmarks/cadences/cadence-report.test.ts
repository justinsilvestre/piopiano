import { describe, expect, it } from "vitest";
import { figuresOfSummary } from "../runs/summary-figures";
import { cadenceLines, cadenceSections } from "./cadence-report";
import type { CadenceFigures, CadenceResult } from "./cadence-standing";

/** A shared PAC the engine names in hindsight only as an IAC. */
const PAC: CadenceResult = {
  kind: "PAC",
  agreement: "Both",
  expert: "expert",
  source: "Labelled",
  where: "m4 b1",
  key: "C",
  atTheTime: "Named",
  hindsight: "Preferred",
  kindAtTheTime: "OtherKind",
  kindInHindsight: "OtherKind",
  onset: 3,
  measureLength: 1,
  beat: 0.25,
  unmet: [],
};

const figures = (references: readonly CadenceResult[]): CadenceFigures => ({
  minutes: 1,
  references,
  differences: [],
  falseAtTheTime: [],
  falseInHindsight: [],
  derivations: [],
});

const summaryFigures = (references: readonly CadenceResult[]) =>
  figuresOfSummary(
    cadenceSections([{ kind: "Mozart", figures: [figures(references)] }]).join(
      "\n\n",
    ),
  );

describe("cadenceSections", () => {
  it("counts a PAC named only as an IAC as not named by kind", () => {
    expect(
      summaryFigures([PAC])[
        "Cadences › At the experts' authentic cadences, by kind"
      ]?.["Mozart · both experts · PAC"]?.["Named in hindsight"],
    ).toBe(0);
  });

  it("keeps counting it as named by family", () => {
    expect(
      summaryFigures([PAC])["Cadences › At the experts' cadences"]?.[
        "Mozart · both experts · PAC"
      ]?.["Named in hindsight"],
    ).toBe(1);
  });

  it("gives no row by kind for a half cadence", () => {
    expect(
      summaryFigures([{ ...PAC, kind: "HC" }])[
        "Cadences › At the experts' authentic cadences, by kind"
      ]?.["Mozart · both experts · HC"],
    ).toBeUndefined();
  });
});

describe("cadenceLines", () => {
  it("says how the engine stands at a PAC as a PAC", () => {
    expect(cadenceLines(figures([PAC]))[1]).toContain(
      "As a PAC: at the time another kind only; in hindsight another kind only.",
    );
  });
});
