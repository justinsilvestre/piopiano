import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { resolutionCostAfter } from "#state/harmonicAnalysis/engine/resolutionCosts.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** A chord hypothesis of the given chord over the given span. */
const chordOver = (
  id: string,
  span: readonly [number, number | undefined],
  of: Chord,
) => ({
  ...chordForTest(id, span),
  chord: of,
});

/** The cost of passing from the first chord to the second, with C major heard from the given event on. */
function costOf(first: Chord, second: Chord, keyStart = 0): number {
  const before = chordOver("first", [2, 4], first);
  const after = chordOver("second", [4, undefined], second);
  const hypotheses = new Map<string, Hypothesis>(
    [keyForTest("key", [keyStart, undefined]), before, after].map((each) => [
      each.id,
      each,
    ]),
  );
  return resolutionCostAfter(hypotheses, after)("first");
}

describe("resolutionCostAfter", () => {
  it("lowers the cost of passing from V to I", () => {
    expect(costOf(chord("G"), chord("C"))).toBeLessThan(0);
  });

  it("lowers the cost of passing from an applied dominant to the triad it is applied to", () => {
    expect(costOf(chord("D"), chord("G"))).toBeLessThan(0);
  });

  it("leaves the cost of passing from V to vi as it is", () => {
    expect(costOf(chord("G"), chord("A", "Minor"))).toBe(0);
  });

  it("leaves the cost of passing from I to IV as it is", () => {
    expect(costOf(chord("C"), chord("F"))).toBe(0);
  });

  it("leaves the cost as it is in a key that begins with the dominant", () => {
    expect(costOf(chord("G"), chord("C"), 2)).toBe(0);
  });
});
