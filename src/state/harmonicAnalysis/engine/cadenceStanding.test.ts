import { describe, expect, it } from "vitest";
import { cadencesFollowingPhrases } from "#state/harmonicAnalysis/engine/cadenceStanding.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  cadenceConditions,
  phrase,
} from "#state/harmonicAnalysis/patterns/cadence.ts";

/** A perfect authentic cadence from event 4, of the given status, with the given reasons, and a phrase ending with it, of the given status. */
function hypothesesWith(
  cadenceStatus: Status,
  isMet: boolean,
  phraseStatus: Status,
): ReadonlyMap<string, Hypothesis> {
  return new Map<string, Hypothesis>([
    [
      "cadence",
      {
        ...chordForTest("cadence", [4, undefined]),
        kind: "Cadence",
        cadence: "Authentic",
        status: cadenceStatus,
        reasons: [
          { condition: cadenceConditions.endsPhrase, isMet, noteIds: [] },
        ],
        goalStart: 6,
        goalEnd: undefined,
      } as unknown as Hypothesis,
    ],
    [
      "phrase",
      {
        ...chordForTest("phrase", [0, undefined], ["cadence"]),
        kind: "Phrase",
        pattern: phrase,
        status: phraseStatus,
        cadenceIds: ["cadence"],
        goal: 6,
      } as unknown as Hypothesis,
    ],
  ]);
}

function phraseReasonOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): Hypothesis["reasons"][number] | undefined {
  return cadencesFollowingPhrases(hypotheses)[0]?.reasons.find(
    (each) => each.condition === cadenceConditions.endsPhrase,
  );
}

describe("cadencesFollowingPhrases", () => {
  describe("for a cadence set aside that a likely phrase now ends with", () => {
    it("names that phrase as the ground of its phrase condition", () => {
      expect(
        phraseReasonOf(hypothesesWith("Unlikely", false, "Open"))?.via,
      ).toBe("phrase");
    });
  });

  describe("for a likely cadence that no likely phrase ends with any more", () => {
    it("names no ground for its phrase condition", () => {
      expect(
        phraseReasonOf(hypothesesWith("Open", true, "Unlikely"))?.via,
      ).toBeUndefined();
    });
  });
});
