import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chordGroupIdsOf } from "./chord-group-ids";

/** Notes F#4, D4, B3 and G3 sound at event 0, with ids 0 to 3 from the highest down. */
const HEARD = heardUpTo(
  observe(
    stepsOf([
      {
        at: 0,
        notes: ["F#4", "D4", "B3", "G3"].map((name) => ({ name, length: 1 })),
      },
    ]),
  ),
  0,
);

const READING = {
  heard: HEARD,
  rankings: {
    Chord: {
      best: [{ id: "heard", from: 0, to: 1 }],
      alternatives: [],
      margin: 6,
    },
  },
};

const chordOver = (
  id: string,
  memberIds: readonly number[],
): ChordHypothesis => ({
  ...chordForTest(id, [0, undefined]),
  memberIds,
});

const heard = chordOver("heard", [1, 2, 3]);

describe("chordGroupIdsOf", () => {
  it("groups rivals that read the same notes as the chord heard", () => {
    const shown = [
      heard,
      chordOver("seventh", [0, 1, 2, 3]),
      chordOver("again", [1, 2, 3]),
    ];
    expect(chordGroupIdsOf(READING, shown)).toEqual([["seventh", "again"]]);
  });

  it("leaves a lone rival out of any group", () => {
    const shown = [heard, chordOver("seventh", [0, 1, 2, 3])];
    expect(chordGroupIdsOf(READING, shown)).toEqual([]);
  });

  it("leaves out rivals that read other notes", () => {
    const shown = [heard, chordOver("high", [0]), chordOver("also high", [0])];
    expect(chordGroupIdsOf(READING, shown)).toEqual([]);
  });
});
