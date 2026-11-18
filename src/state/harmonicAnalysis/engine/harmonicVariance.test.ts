import { describe, expect, it } from "vitest";
import { varianceCostsAmong } from "#state/harmonicAnalysis/engine/harmonicVariance.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/observations/passageForTest.ts";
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

const before: ChordHypothesis = {
  ...chordForTest("chord:0:B", [0, 1]),
  chord: chord("B"),
};

/** A chord on the given root lasting one beat from the second event, after the B-major chord, with the given share of its members heard. */
function costAfterB(root: string, quality: Quality, fit: number): number {
  const after: ChordHypothesis = {
    ...chordForTest(`chord:1:${root}`, [1, 2]),
    chord: chord(root, quality),
    fit,
  };
  const costs = varianceCostsAmong(heard, new Map([[before.id, before]]));
  return costs(after)(before.id);
}

describe("varianceCostsAmong", () => {
  it("costs a chord heard in part more the farther its root lies from the root before on the line of fifths", () => {
    expect(
      costAfterB("G", "Major", 2 / 3) - costAfterB("E", "Minor", 2 / 3),
    ).toBe(0.75);
  });

  it("costs a chord heard in full nothing", () => {
    expect(costAfterB("G", "Major", 1)).toBe(0);
  });
});
