import { describe, expect, it } from "vitest";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { labelFreeFiguresOf } from "./label-free-figures.ts";

const HEARD = heardUpTo(
  observe(stepsOf([{ at: 0, notes: [{ name: "C4", length: 1 }] }])),
  0,
);

/** A C-major triad over events 0 to 3, and an A-minor triad over the same events. */
const C_MAJOR = chordForTest("c", [0, 3]);
const A_MINOR = { ...chordForTest("a", [0, 3]), chord: chord("A", "Minor") };

const readingOf = (
  hypotheses: readonly Hypothesis[],
  best: readonly Readonly<{ id: string; from: number; to: number }>[],
) => ({
  heard: HEARD,
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  rankings: {
    Chord: { best, alternatives: [], margin: 6 },
  } satisfies Rankings,
});

const LENGTHS = [0.25, 0.25, 0.5];

describe("labelFreeFiguresOf", () => {
  describe("when the analysis keeps preferring the chord it first heard", () => {
    const steady = [1, 2, 3].map((to) =>
      readingOf([C_MAJOR], [{ id: "c", from: 0, to }]),
    );

    it("counts no change of the preferred chord", () => {
      expect(labelFreeFiguresOf(steady, LENGTHS).chord.changes).toBe(0);
    });

    it("finds no chord preferred late", () => {
      expect(labelFreeFiguresOf(steady, LENGTHS).chord.late.time).toBe(0);
    });
  });

  describe("when the analysis comes to prefer a chord it did not offer at first", () => {
    const changing = [
      readingOf([C_MAJOR], [{ id: "c", from: 0, to: 1 }]),
      readingOf([C_MAJOR], [{ id: "c", from: 0, to: 2 }]),
      readingOf([C_MAJOR, A_MINOR], [{ id: "a", from: 0, to: 3 }]),
    ];

    it("counts the stretch it hears again as one change", () => {
      expect(labelFreeFiguresOf(changing, LENGTHS).chord.changes).toBe(1);
    });

    it("finds the chord preferred late where it was not shown at the end of its stretch", () => {
      const lateSnapshots = [
        ...changing.slice(0, 2),
        readingOf([C_MAJOR], [{ id: "c", from: 0, to: 3 }]),
        readingOf([C_MAJOR, A_MINOR], [{ id: "a", from: 0, to: 3 }]),
      ];
      expect(
        labelFreeFiguresOf(lateSnapshots, [...LENGTHS, 1]).chord.late,
      ).toEqual({ time: 1, starts: [0] });
    });
  });

  describe("when the analysis prefers no chord at first", () => {
    const filling = [
      readingOf([], []),
      readingOf([C_MAJOR], [{ id: "c", from: 0, to: 2 }]),
      readingOf([C_MAJOR], [{ id: "c", from: 0, to: 3 }]),
    ];

    it("counts the music blank at the time", () => {
      expect(labelFreeFiguresOf(filling, LENGTHS).chord.blankAtTheTime).toEqual(
        { time: 0.25, starts: [0] },
      );
    });

    it("counts no music blank in hindsight", () => {
      expect(
        labelFreeFiguresOf(filling, LENGTHS).chord.blankInHindsight.time,
      ).toBe(0);
    });
  });

  it("weighs the chords shown at each moment by the moment's time", () => {
    const both = readingOf([C_MAJOR, A_MINOR], [{ id: "c", from: 0, to: 3 }]);
    expect(labelFreeFiguresOf([both, both, both], LENGTHS).chords).toBe(2);
  });
});
