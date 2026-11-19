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
  return resolutionCostAfter(hypotheses, after, ENTRY_COST)("first");
}

/** What taking up the second chord costs a path in these tests. */
const ENTRY_COST = 3;

/** The cost of passing from a G-major chord over D to the given chord, in root position. */
function costAfterSixFour(second: Chord): number {
  const sixFour = { ...chordOver("first", [2, 4], chord("G")), bassMember: 2 };
  const after = chordOver("second", [4, undefined], second);
  const hypotheses = new Map<string, Hypothesis>(
    [sixFour, after].map((each) => [each.id, each]),
  );
  return resolutionCostAfter(hypotheses, after, ENTRY_COST)("first");
}

describe("resolutionCostAfter", () => {
  it("lowers the cost of passing from V to I", () => {
    expect(costOf(chord("G"), chord("C"))).toBeLessThan(0);
  });

  it("lowers the cost of passing from an applied dominant to the triad it is applied to", () => {
    expect(costOf(chord("D"), chord("G"))).toBeLessThan(0);
  });

  it("lowers the cost of passing from vii° to I", () => {
    expect(costOf(chord("B", "Diminished"), chord("C"))).toBeLessThan(0);
  });

  it("lowers the cost of passing from vii°⁷ to I", () => {
    expect(
      costOf(chord("B", "HalfDiminishedSeventh"), chord("C")),
    ).toBeLessThan(0);
  });

  it("lowers the cost of passing from an applied leading-tone chord to the triad it is applied to", () => {
    expect(costOf(chord("F#", "Diminished"), chord("G"))).toBeLessThan(0);
  });

  it("leaves the cost of passing from vii° to vi as it is", () => {
    expect(costOf(chord("B", "Diminished"), chord("A", "Minor"))).toBe(0);
  });

  it("leaves the cost of passing from V to vi as it is", () => {
    expect(costOf(chord("G"), chord("A", "Minor"))).toBe(0);
  });

  it("leaves the cost of passing from I to IV as it is", () => {
    expect(costOf(chord("C"), chord("F"))).toBe(0);
  });

  it("takes away the whole cost of taking up the dominant on the bass of a six-four chord", () => {
    expect(costAfterSixFour(chord("D"))).toBe(-ENTRY_COST);
  });

  it("leaves the cost of passing from a six-four chord to any other chord as it is", () => {
    expect(costAfterSixFour(chord("C"))).toBe(0);
  });

  it("leaves the cost as it is in a key that begins with the dominant", () => {
    expect(costOf(chord("G"), chord("C"), 2)).toBe(0);
  });
});
