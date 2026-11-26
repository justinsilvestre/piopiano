import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { leaderAsOpened } from "#state/harmonicAnalysis/engine/layers/chordsBehind/leaderAsOpened.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** Four notes, one an event, heard up to the last. */
const heard = heardUpTo(observe(stepsOf(melody("C4", "E4", "G4", "C5"))), 3);

/** A C-major chord over the four notes, heard from the first, opened at the event given. */
const extended = (openedAt: number | undefined): ChordHypothesis => ({
  ...chordForTest("chord:2:C", [0, 4]),
  memberIds: heard.notes.map((note) => note.id),
  openedAt,
});

describe("leaderAsOpened", () => {
  it("hears the leader from the event it was opened at", () => {
    expect(leaderAsOpened(heard, extended(2))?.start).toBe(2);
  });

  it("keeps the members heard from the event it was opened at", () => {
    expect(leaderAsOpened(heard, extended(2))?.memberIds).toEqual(
      heard.notes.filter((note) => note.eventIndex >= 2).map((note) => note.id),
    );
  });

  it("gives nothing for a leader heard from the event it was opened at", () => {
    expect(leaderAsOpened(heard, extended(undefined))).toBeUndefined();
  });
});
