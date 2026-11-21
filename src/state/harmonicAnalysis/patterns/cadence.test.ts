import { describe, expect, it } from "vitest";
import {
  cadenceFit,
  deceptiveCadence,
  evadedCadence,
  halfCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  isAuthenticArrival,
  isCadentialApproach,
  isContrapuntalCadence,
  isEvasion,
  isHalfCadenceGoal,
  isPerfect,
  isStructuralCadence,
  isTonicOnTop,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
  plagalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { numeralOf } from "#state/harmonicAnalysis/patterns/numeral.ts";

const inC = key("C");
const dominant = numeralOf(chord("G"), inC, 0);
const tonic = numeralOf(chord("C"), inC, 0);
const subdominant = numeralOf(chord("F"), inC, 0);

describe("isAuthenticArrival", () => {
  it("holds for V to I", () => {
    expect(isAuthenticArrival(dominant, tonic)).toBe(true);
  });

  it("does not hold for IV to I", () => {
    expect(isAuthenticArrival(subdominant, tonic)).toBe(false);
  });
});

describe("isHalfCadenceGoal", () => {
  it("holds for the major triad on the fifth degree", () => {
    expect(isHalfCadenceGoal(chord("G"), dominant)).toBe(true);
  });

  it("does not hold for the tonic", () => {
    expect(isHalfCadenceGoal(chord("C"), tonic)).toBe(false);
  });
});

describe("isPerfect", () => {
  const leadingTone = numeralOf(chord("B", "Diminished"), inC, 0);

  it("holds for root-position chords with the tonic on top", () => {
    expect(isPerfect(dominant, 0, 0, isTonicOnTop(0, inC))).toBe(true);
  });

  it("does not hold with the third of the tonic on top", () => {
    expect(isPerfect(dominant, 0, 0, isTonicOnTop(4, inC))).toBe(false);
  });

  it("does not hold with the dominant inverted", () => {
    expect(isPerfect(dominant, 1, 0, isTonicOnTop(0, inC))).toBe(false);
  });

  it("does not hold for vii° in root position", () => {
    expect(isPerfect(leadingTone, 0, 0, isTonicOnTop(0, inC))).toBe(false);
  });
});

describe("isEvasion", () => {
  const firstInversionTonic = numeralOf(chord("C"), inC, 1);

  it("holds for V in root position to I⁶", () => {
    expect(isEvasion(dominant, 0, firstInversionTonic, 1)).toBe(true);
  });

  it("does not hold for V in root position to I", () => {
    expect(isEvasion(dominant, 0, tonic, 0)).toBe(false);
  });

  it("does not hold for V⁶ to I⁶", () => {
    expect(isEvasion(dominant, 1, firstInversionTonic, 1)).toBe(false);
  });
});

describe("cadenceFit", () => {
  it("counts an authentic cadence's two chords as two of its three conditions", () => {
    expect(cadenceFit("Authentic")).toBeCloseTo(2 / 3);
  });

  it("counts a half cadence's goal chord as one of its two conditions", () => {
    expect(cadenceFit("Half")).toBe(1 / 2);
  });
});

describe("isStructuralCadence", () => {
  it("holds for a perfect authentic cadence", () => {
    expect(
      isStructuralCadence({
        cadence: "Authentic",
        pattern: perfectAuthenticCadence,
      }),
    ).toBe(true);
  });

  it("holds for an imperfect authentic cadence in root position", () => {
    expect(
      isStructuralCadence({
        cadence: "Authentic",
        pattern: imperfectAuthenticCadence,
      }),
    ).toBe(true);
  });

  it("holds for a half cadence", () => {
    expect(isStructuralCadence({ cadence: "Half", pattern: halfCadence })).toBe(
      true,
    );
  });

  it("does not hold for an inverted imperfect authentic cadence", () => {
    expect(
      isStructuralCadence({
        cadence: "Authentic",
        pattern: invertedImperfectAuthenticCadence,
      }),
    ).toBe(false);
  });

  it("does not hold for a leading-tone imperfect authentic cadence", () => {
    expect(
      isStructuralCadence({
        cadence: "Authentic",
        pattern: leadingToneImperfectAuthenticCadence,
      }),
    ).toBe(false);
  });

  it("does not hold for a plagal cadence", () => {
    expect(
      isStructuralCadence({ cadence: "Plagal", pattern: plagalCadence }),
    ).toBe(false);
  });
});

describe("isContrapuntalCadence", () => {
  const ROOT = 0;
  const FIRST_INVERSION = 1;

  it("holds for an inverted imperfect authentic cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Authentic", pattern: invertedImperfectAuthenticCadence },
        FIRST_INVERSION,
      ),
    ).toBe(true);
  });

  it("holds for a leading-tone imperfect authentic cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Authentic", pattern: leadingToneImperfectAuthenticCadence },
        ROOT,
      ),
    ).toBe(true);
  });

  it("holds for a plagal cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Plagal", pattern: plagalCadence },
        ROOT,
      ),
    ).toBe(true);
  });

  it("holds for a half cadence on an inverted V", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Half", pattern: halfCadence },
        FIRST_INVERSION,
      ),
    ).toBe(true);
  });

  it("does not hold for a half cadence on V in root position", () => {
    expect(
      isContrapuntalCadence({ cadence: "Half", pattern: halfCadence }, ROOT),
    ).toBe(false);
  });

  it("does not hold for a perfect authentic cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Authentic", pattern: perfectAuthenticCadence },
        ROOT,
      ),
    ).toBe(false);
  });

  it("does not hold for an imperfect authentic cadence in root position", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Authentic", pattern: imperfectAuthenticCadence },
        ROOT,
      ),
    ).toBe(false);
  });

  it("does not hold for an evaded cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Evaded", pattern: evadedCadence },
        FIRST_INVERSION,
      ),
    ).toBe(false);
  });

  it("does not hold for a deceptive cadence", () => {
    expect(
      isContrapuntalCadence(
        { cadence: "Deceptive", pattern: deceptiveCadence },
        ROOT,
      ),
    ).toBe(false);
  });
});

describe("isCadentialApproach", () => {
  const approach = (root: string, quality: Quality, bassMember: number) => {
    const chosen = chord(root, quality);
    const numeral = numeralOf(chosen, inC, bassMember);
    return (
      numeral !== undefined && isCadentialApproach(chosen, numeral, bassMember)
    );
  };

  it("holds for ii⁶", () => {
    expect(approach("D", "Minor", 1)).toBe(true);
  });

  it("holds for IV", () => {
    expect(approach("F", "Major", 0)).toBe(true);
  });

  it("holds for iv borrowed from the minor", () => {
    expect(approach("F", "Minor", 0)).toBe(true);
  });

  it("holds for an applied dominant of V", () => {
    expect(approach("F#", "DiminishedSeventh", 0)).toBe(true);
  });

  it("holds for the Neapolitan sixth", () => {
    expect(approach("Db", "Major", 1)).toBe(true);
  });

  it("holds for an augmented sixth chord", () => {
    expect(
      isCadentialApproach(
        chord("Ab", "GermanSixth"),
        { kind: "AugmentedSixth", degree: 6, text: "Ger⁺⁶" },
        0,
      ),
    ).toBe(true);
  });

  it("holds for the tonic six-four", () => {
    expect(approach("C", "Major", 2)).toBe(true);
  });

  it("does not hold for I in root position", () => {
    expect(approach("C", "Major", 0)).toBe(false);
  });

  it("does not hold for I⁶", () => {
    expect(approach("C", "Major", 1)).toBe(false);
  });

  it("does not hold for vi", () => {
    expect(approach("A", "Minor", 0)).toBe(false);
  });

  it("does not hold for an applied dominant of another degree", () => {
    expect(approach("A", "Major", 0)).toBe(false);
  });
});
