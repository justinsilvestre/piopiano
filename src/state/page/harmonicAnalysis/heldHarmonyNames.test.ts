import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { heldHarmony } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { heldHarmonyNamed } from "#state/page/harmonicAnalysis/heldHarmonyNames.ts";
import { labelFormsOf } from "#state/page/harmonicAnalysis/labelForms.ts";

const held: Hypothesis = {
  id: "held",
  layer: "Harmony",
  label: "C: I held",
  claim:
    "A C-major triad is the harmony beneath the chords here, which embellish it.",
  pattern: heldHarmony,
  dependsOn: ["chord", "numeral", "chord again"],
};

const numeral: Hypothesis = {
  id: "numeral",
  layer: "Function",
  label: "C: I",
  claim: "In C major, the C-major triad is I, the tonic.",
};

const chord: Hypothesis = {
  id: "chord",
  layer: "Harmony",
  label: "C",
  claim: "",
};

const named = (endsOnItsHarmony = true) =>
  heldHarmonyNamed(
    held,
    (id) => [held, numeral, chord].find((each) => each.id === id),
    endsOnItsHarmony,
  );

describe("heldHarmonyNamed", () => {
  it("names the harmony as held throughout", () => {
    expect(named().label).toBe("C: I throughout");
  });

  it("gives the label shorter forms down to the numeral alone", () => {
    expect(labelFormsOf(named())).toEqual([
      "C: I throughout",
      "I throughout",
      "I",
    ]);
  });

  it("says that the chords are one harmony, which the chords between decorate", () => {
    expect(named().claim).toBe(
      "These chords are one harmony, C major, the tonic. The chords between decorate it.",
    );
  });

  it("says that the chords after it decorate it where the harmony does not return", () => {
    expect(named(false).claim).toBe(
      "These chords are one harmony, C major, the tonic. The chords after it decorate it.",
    );
  });

  it("names it as a reading of the numerals row", () => {
    expect(named().layer).toBe("Function");
  });

  it("gives any other reading back as it is", () => {
    expect(heldHarmonyNamed(chord, () => undefined, true)).toBe(chord);
  });
});
