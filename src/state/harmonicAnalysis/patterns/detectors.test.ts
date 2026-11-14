import { describe, expect, it } from "vitest";
import {
  chord,
  contextFor,
  key,
  span,
} from "#state/harmonicAnalysis/engine/contextForTest.ts";
import { contributionsOf } from "#state/harmonicAnalysis/engine/scoring.ts";
import {
  melody,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { weights } from "#state/harmonicAnalysis/patterns/weights.ts";

const cOverC: readonly TestEvent[] = [
  {
    at: 0,
    notes: [
      { name: "C5", length: 0.25 },
      { name: "C3", length: 1, hand: "LeftHand" },
    ],
  },
  { at: 0.25, notes: [{ name: "E5", length: 0.25 }] },
  { at: 0.5, notes: [{ name: "G5", length: 0.25 }] },
  { at: 0.75, notes: [{ name: "F#5", length: 0.25 }] },
];

/** The amount an interpretation earns for one finding, by the finding's key. */
function amountOf(
  findingKey: string,
  events: readonly TestEvent[],
  ...segments: Parameters<typeof contextFor>[1]
) {
  return contributionsOf(contextFor(events, segments)).find(
    (contribution) => contribution.key === findingKey,
  )?.amount;
}

describe("detectors", () => {
  describe("of harmony", () => {
    it("count each note that belongs to the chord", () => {
      expect(amountOf("chord-tones:0", cOverC, span(0, chord("C")))).toBe(
        4 * weights.harmony.chordTone,
      );
    });

    it("credit a chord whose root is in the bass", () => {
      expect(amountOf("root-in-bass:0", cOverC, span(0, chord("C")))).toBe(
        weights.harmony.rootInBass,
      );
    });

    it("charge each harmony after the first", () => {
      expect(
        amountOf(
          "new-harmony:2",
          cOverC,
          span(0, chord("C")),
          span(2, chord("E", "Minor")),
        ),
      ).toBe(weights.complexity.newHarmony);
    });
  });

  describe("of keys", () => {
    it("charge a note outside the key's scale", () => {
      expect(amountOf("scale:4", cOverC, span(0, chord("C")))).toBe(
        weights.key.outOfScale,
      );
    });

    it("credit a first key with the score's key signature", () => {
      expect(amountOf("signature", cOverC, span(0, chord("C")))).toBe(
        weights.key.signatureMatch,
      );
    });

    it("charge a change of key", () => {
      expect(
        amountOf(
          "modulation:2",
          cOverC,
          span(0, chord("C")),
          span(2, chord("E", "Minor"), key("G")),
        ),
      ).toBe(weights.complexity.keyChange);
    });
  });

  describe("of embellishments", () => {
    it("credit a passing tone", () => {
      expect(
        amountOf("role:1", melody("C5", "D5", "E5"), span(0, chord("C"))),
      ).toBe(weights.embellishment.passingTone);
    });

    it("charge a note no pattern explains", () => {
      expect(
        amountOf("role:1", melody("C5", "D5", "G5"), span(0, chord("C"))),
      ).toBe(weights.complexity.unexplainedNote);
    });

    it("say what an open match still needs", () => {
      const open = contributionsOf(
        contextFor(melody("C5", "D5"), [span(0, chord("C"))]),
      ).find((each) => each.key === "role:1");
      expect(open?.expects).toBe("to move on by step");
    });
  });

  describe("of chords in a key", () => {
    it("credit a dominant followed by its tonic", () => {
      expect(
        amountOf(
          "progression:2",
          melody("G4", "B4", "C5"),
          span(0, chord("G")),
          span(2, chord("C")),
        ),
      ).toBe(weights.function.dominantToTonic);
    });
  });
});
