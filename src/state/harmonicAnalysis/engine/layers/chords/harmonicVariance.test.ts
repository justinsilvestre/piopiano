import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/layers/chords/harmonicVariance.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** Quarter notes on three beats of 4/4, heard to the third. */
const heard = heardUpTo(
  observe(
    stepsOf([
      { at: 0, notes: [{ name: "C5", length: 1 / 4 }] },
      { at: 1 / 4, notes: [{ name: "C5", length: 1 / 4 }] },
      { at: 2 / 4, notes: [{ name: "C5", length: 1 / 4 }] },
    ]),
  ),
  2,
);

/** What a chord on the given root, lasting one beat from the second event with the given share of its members heard, costs after the given chord. */
function costAfter(
  before: ChordHypothesis,
  [root, quality, fit]: readonly [string, Quality, number],
  keys: readonly Hypothesis[] = [],
): number {
  const after: ChordHypothesis = {
    ...chordForTest(`chord:1:${root}`, [1, 2]),
    chord: chord(root, quality),
    fit,
  };
  const hypotheses = new Map<string, Hypothesis>(
    [...keys, before].map((each) => [each.id, each]),
  );
  return varianceCostsAmong(heard, hypotheses)(after)(before.id);
}

/** A chord on the given root over the first event. */
function chordBefore(
  root: string,
  quality: Quality = "Major",
): ChordHypothesis {
  return {
    ...chordForTest(`chord:0:${root}`, [0, 1]),
    chord: chord(root, quality),
  };
}

describe("varianceCostsAmong", () => {
  it("costs a chord heard in part more the farther its root lies from the root before on the line of fifths", () => {
    expect(
      costAfter(chordBefore("B"), ["G", "Major", 2 / 3]) -
        costAfter(chordBefore("B"), ["F#", "Minor", 2 / 3]),
    ).toBe(0.75);
  });

  it("costs a chord heard in full nothing", () => {
    expect(costAfter(chordBefore("B"), ["G", "Major", 1])).toBe(0);
  });

  describe("when the root falls a fifth from the root before", () => {
    it("credits a perfect fifth below with one fifth's cost", () => {
      expect(
        costAfter(chordBefore("B"), ["F#", "Minor", 2 / 3]) -
          costAfter(chordBefore("B"), ["E", "Minor", 2 / 3]),
      ).toBe(0.25);
    });

    it("credits the scale's diminished fifth below in a key heard where the chord begins", () => {
      expect(
        costAfter(chordBefore("F"), ["B", "Diminished", 2 / 3]) -
          costAfter(
            chordBefore("F"),
            ["B", "Diminished", 2 / 3],
            [keyForTest("key", [0, undefined])],
          ),
      ).toBe(0.25);
    });

    it("does not credit a diminished fifth where no key heard holds both roots in its scale", () => {
      expect(costAfter(chordBefore("F"), ["B", "Diminished", 2 / 3])).toBe(1.5);
    });
  });
});
