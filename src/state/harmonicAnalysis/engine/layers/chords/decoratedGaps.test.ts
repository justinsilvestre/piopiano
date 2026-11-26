import { describe, expect, it } from "vitest";
import {
  behindForTest,
  chordForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  decoratedGaps,
  isDecorated,
  isDecoratingChordAfter,
} from "#state/harmonicAnalysis/engine/layers/chords/decoratedGaps.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const quarter = (at: number, ...names: readonly string[]): TestEvent => ({
  at,
  notes: names.map((name) => ({ name, length: 0.25 })),
});

/** A C chord on the downbeat, the gap's notes on beat two, and C again on beat three. */
const passageWithGap = (...gapNotes: readonly string[]) =>
  heardUpTo(
    observe(
      stepsOf([
        quarter(0, "C4", "E4", "G4"),
        quarter(0.25, ...gapNotes),
        quarter(0.5, "C4"),
      ]),
    ),
    2,
  );

const copyOver = (start: number, end: number): ChordHypothesis => ({
  ...chordForTest(`behind:G:${start}`, [start, end]),
  chord: chord("G"),
  behind: behindForTest("leader", "loneLine"),
});

const chordBefore = (root: string): ChordHypothesis => ({
  ...chordForTest("chord:0", [0, 1]),
  chord: chord(root),
});

const gapsOf = (
  heard: ReturnType<typeof passageWithGap>,
  hypotheses: readonly Hypothesis[],
) =>
  decoratedGaps(
    heard,
    new Map(hypotheses.map((each) => [each.id, each])),
    [{ copy: copyOver(1, 2), gapStart: 1, gapEnd: 2 }],
    [{ id: "chord:0", from: 0, to: 1 }],
  );

const after = chordForTest("chord:2:C", [2, 3]);

describe("decoratedGaps", () => {
  it("finds a gap whose lone note steps into the chord after it", () => {
    expect(
      gapsOf(passageWithGap("B3"), [chordBefore("C"), after]).map(
        (each) => each.after.id,
      ),
    ).toEqual(["chord:2:C"]);
  });

  it("leaves out a gap whose note leaps into the chord after it", () => {
    expect(gapsOf(passageWithGap("A3"), [chordBefore("C"), after])).toEqual([]);
  });

  it("leaves out a gap that strikes a full triad", () => {
    expect(
      gapsOf(passageWithGap("D4", "F4", "A4"), [chordBefore("C"), after]),
    ).toEqual([]);
  });

  describe("when the chord before the gap is the same chord", () => {
    it("hears the chord after from the gap's start", () => {
      expect(
        gapsOf(passageWithGap("B3"), [chordBefore("C"), after])[0]
          ?.isHeardFromGap,
      ).toBe(true);
    });
  });

  describe("when another chord comes before a gap on a weaker beat", () => {
    it("leaves the gap without a chord", () => {
      expect(
        gapsOf(passageWithGap("B3"), [chordBefore("F"), after])[0]
          ?.isHeardFromGap,
      ).toBe(false);
    });
  });

  describe("when the gap falls on a stronger beat than the chord after it", () => {
    it("hears the chord after from the gap's start", () => {
      const heard = heardUpTo(
        observe(
          stepsOf([
            quarter(0.75, "F4", "A4", "C5"),
            quarter(1, "B3"),
            quarter(1.25, "C4"),
          ]),
        ),
        2,
      );
      expect(gapsOf(heard, [chordBefore("F"), after])[0]?.isHeardFromGap).toBe(
        true,
      );
    });
  });
});

describe("isDecorated", () => {
  it("finds a copy's gap that overlaps a decorated gap", () => {
    const decorated = gapsOf(passageWithGap("B3"), [chordBefore("C"), after]);
    expect(
      isDecorated(decorated, {
        copy: copyOver(0, 2),
        gapStart: 1,
        gapEnd: 2,
      }),
    ).toBe(true);
  });
});

describe("isDecoratingChordAfter", () => {
  const isDecorating = (note: string) =>
    isDecoratingChordAfter(passageWithGap(note), new Map([[after.id, after]]), {
      gapStart: 1,
      gapEnd: 2,
    });

  it("holds for a lone note that steps into the chord heard after it", () => {
    expect(isDecorating("B3")).toBe(true);
  });

  it("fails for a lone note that leaps into the chord heard after it", () => {
    expect(isDecorating("A3")).toBe(false);
  });
});
