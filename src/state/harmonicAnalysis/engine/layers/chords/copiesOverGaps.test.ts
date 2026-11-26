import { describe, expect, it } from "vitest";
import {
  behindForTest,
  chordForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  copiesOverGaps,
  gapReadingIdOf,
} from "#state/harmonicAnalysis/engine/layers/chords/copiesOverGaps.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

/** Five notes, one an event, heard up to the last. */
const heard = heardUpTo(
  observe(stepsOf(melody("C4", "E4", "G4", "E4", "C4"))),
  4,
);

const copy = (start: number, end: number): Hypothesis => ({
  ...chordForTest(`behind:C:${start}`, [start, end]),
  behind: behindForTest("leader", "earlierBeat"),
});

const gapsOf = (hypotheses: readonly Hypothesis[], from = 0) =>
  copiesOverGaps(
    heard,
    new Map(hypotheses.map((each) => [each.id, each])),
    from,
  ).map(({ copy, gapStart, gapEnd }) => `${copy.id}@${gapStart}-${gapEnd}`);

describe("copiesOverGaps", () => {
  it("finds a copy over an event that no chord of its own covers", () => {
    expect(
      gapsOf([
        chordForTest("chord:0:C", [0, 1]),
        copy(0, 3),
        chordForTest("chord:2:C", [2, 4]),
      ]),
    ).toEqual(["behind:C:0@1-2"]);
  });

  it("leaves out a copy whose events chords of their own cover", () => {
    expect(
      gapsOf([
        chordForTest("chord:0:C", [0, 2]),
        copy(0, 3),
        chordForTest("chord:2:C", [2, 4]),
      ]),
    ).toEqual([]);
  });

  it("finds a copy over a stretch that only a chord set aside covers", () => {
    expect(
      gapsOf([
        chordForTest("chord:0:C", [0, 1]),
        { ...chordForTest("chord:1:C", [1, 2]), status: "Unlikely" },
        copy(1, 2),
      ]),
    ).toEqual(["behind:C:1@1-2"]);
  });

  it("leaves out a copy whose span has not ended by the latest event", () => {
    expect(gapsOf([chordForTest("chord:0:C", [0, 1]), copy(1, 5)])).toEqual([]);
  });

  it("leaves out a copy that begins before the earliest event weighed", () => {
    expect(gapsOf([copy(0, 3)], 1)).toEqual([]);
  });

  it("finds a copy over a gap that a chord opened over the gap fills", () => {
    expect(
      gapsOf([
        chordForTest("chord:0:C", [0, 1]),
        copy(0, 3),
        chordForTest(gapReadingIdOf(chord("C"), 1), [1, 3]),
      ]),
    ).toEqual(["behind:C:0@1-3"]);
  });
});
