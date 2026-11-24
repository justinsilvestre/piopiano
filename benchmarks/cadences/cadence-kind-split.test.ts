import { describe, expect, it } from "vitest";
import type {
  CadenceHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  halfCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
  plagalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { type CadenceBefore, fineKindOf } from "./cadence-kind-split.ts";

const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;
const G_MAJOR = { tonic: { letter: "G", alter: 0 }, mode: "Major" } as const;
const G = { letter: "G", alter: 0 } as const;

const cadenceOf = (
  cadence: CadenceHypothesis["cadence"],
  pattern: Pattern,
): CadenceHypothesis =>
  ({
    kind: "Cadence",
    id: "cadence",
    cadence,
    pattern,
    key: C_MAJOR,
    restsOn: ["numeral"],
  }) as unknown as CadenceHypothesis;

/** The hypotheses of a half cadence's goal: V as the chord's quality says, with the member in the bass. */
const goalOf = (quality: "Major" | "DominantSeventh", bassMember: number) =>
  new Map<string, Hypothesis>([
    [
      "numeral",
      {
        kind: "Numeral",
        chordId: "chord",
        bassMember,
      } as unknown as Hypothesis,
    ],
    [
      "chord",
      { kind: "Chord", chord: { root: G, quality } } as unknown as Hypothesis,
    ],
  ]);

const kindOf = (
  cadence: CadenceHypothesis,
  before?: CadenceBefore,
  hypotheses = new Map<string, Hypothesis>(),
) => fineKindOf(cadence, hypotheses, before);

describe("fineKindOf", () => {
  describe("for an authentic cadence", () => {
    it("names a perfect one after a half cadence a PAC", () => {
      expect(
        kindOf(cadenceOf("Authentic", perfectAuthenticCadence), {
          kind: "HC",
          key: C_MAJOR,
        }),
      ).toBe("PAC");
    });

    it("names a perfect one after a PAC in the same key a codetta", () => {
      expect(
        kindOf(cadenceOf("Authentic", perfectAuthenticCadence), {
          kind: "PAC",
          key: C_MAJOR,
        }),
      ).toBe("Codetta");
    });

    it("names a perfect one after a PAC in another key a PAC", () => {
      expect(
        kindOf(cadenceOf("Authentic", perfectAuthenticCadence), {
          kind: "PAC",
          key: G_MAJOR,
        }),
      ).toBe("PAC");
    });

    it("names an imperfect one in root position a root-position IAC", () => {
      expect(kindOf(cadenceOf("Authentic", imperfectAuthenticCadence))).toBe(
        "RootIAC",
      );
    });

    it("names an inverted one an inverted IAC, even after a PAC", () => {
      expect(
        kindOf(cadenceOf("Authentic", invertedImperfectAuthenticCadence), {
          kind: "PAC",
          key: C_MAJOR,
        }),
      ).toBe("InvertedIAC");
    });

    it("names one from vii° a leading-tone IAC", () => {
      expect(
        kindOf(cadenceOf("Authentic", leadingToneImperfectAuthenticCadence)),
      ).toBe("LeadingToneIAC");
    });
  });

  describe("for a half cadence", () => {
    it("names one on a V triad in root position", () => {
      expect(
        kindOf(cadenceOf("Half", halfCadence), undefined, goalOf("Major", 0)),
      ).toBe("HalfOnTriad");
    });

    it("names one on V⁷", () => {
      expect(
        kindOf(
          cadenceOf("Half", halfCadence),
          undefined,
          goalOf("DominantSeventh", 0),
        ),
      ).toBe("HalfOnSeventh");
    });

    it("names one on an inverted V", () => {
      expect(
        kindOf(cadenceOf("Half", halfCadence), undefined, goalOf("Major", 1)),
      ).toBe("HalfOnInverted");
    });
  });

  it("names a plagal cadence", () => {
    expect(kindOf(cadenceOf("Plagal", plagalCadence))).toBe("Plagal");
  });
});
