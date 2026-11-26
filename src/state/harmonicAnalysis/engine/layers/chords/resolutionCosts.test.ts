import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  resolutionCostAfter,
  resolvesAugmentedSixthAsSixFour,
  resolvesSixFour,
} from "#state/harmonicAnalysis/engine/layers/chords/resolutionCosts.ts";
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

  it("leaves the cost as it is in a key that begins with the dominant", () => {
    expect(costOf(chord("G"), chord("C"), 2)).toBe(0);
  });

  describe("after an augmented sixth chord", () => {
    it("lowers the cost of passing to the major triad a half step below its bass", () => {
      expect(costOf(chord("Ab", "GermanSixth"), chord("G"))).toBeLessThan(0);
    });

    it("lowers the cost of passing to the dominant seventh chord a half step below its bass", () => {
      expect(
        costOf(chord("Ab", "ItalianSixth"), chord("G", "DominantSeventh")),
      ).toBeLessThan(0);
    });

    it("leaves the cost of passing to the chord a fifth below its bass as it is", () => {
      expect(costOf(chord("Ab", "GermanSixth"), chord("Db"))).toBe(0);
    });
  });

  it("leaves the cost of passing from a dominant seventh chord to the chord a half step below its root as it is", () => {
    expect(costOf(chord("Ab", "DominantSeventh"), chord("G"))).toBe(0);
  });
});

describe("resolvesSixFour", () => {
  it("holds for the major triad on the fifth of a triad", () => {
    expect(resolvesSixFour(chord("G"), chord("D"))).toBe(true);
  });

  it("holds for the dominant seventh on the fifth of a triad", () => {
    expect(resolvesSixFour(chord("C"), chord("G", "DominantSeventh"))).toBe(
      true,
    );
  });

  it("does not hold for a chord on another root", () => {
    expect(resolvesSixFour(chord("G"), chord("C"))).toBe(false);
  });
});

describe("resolvesAugmentedSixthAsSixFour", () => {
  it("holds for the minor triad whose fifth lies a half step below the augmented sixth chord's bass", () => {
    expect(
      resolvesAugmentedSixthAsSixFour(
        chord("Ab", "GermanSixth"),
        chord("C", "Minor"),
      ),
    ).toBe(true);
  });

  it("does not hold after a dominant seventh chord", () => {
    expect(
      resolvesAugmentedSixthAsSixFour(
        chord("Ab", "DominantSeventh"),
        chord("C", "Minor"),
      ),
    ).toBe(false);
  });
});
