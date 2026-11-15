import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { unlikelyConditions } from "#state/harmonicAnalysis/engine/ranking.ts";
import {
  reconsideredByNotes,
  settledBefore,
} from "#state/harmonicAnalysis/engine/reevaluation.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const observations = observe(steps);
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

/** The ids of the unlikely hypotheses that the notes of the event bear on, given the hypotheses before it. */
function reconsideredIdsAt(eventIndex: number): readonly string[] {
  const before = snapshots[eventIndex - 1];
  return reconsideredByNotes(
    heardUpTo(observations, eventIndex),
    before?.hypotheses ?? new Map(),
    before?.rankings.Key?.best.at(-1)?.id,
  ).map((each) => each.id);
}

const M4 = eventAt(4, 1);

describe("reconsideredByNotes on the opening of Clementi's Sonatina", () => {
  it("weighs G major from measure 4 again when the F♯ of measure 6 is heard", () => {
    expect(reconsideredIdsAt(eventAt(6, 4))).toContain(`key:${M4}:G`);
  });

  it("weighs no key again while every note belongs to the key heard until now", () => {
    expect(
      reconsideredIdsAt(eventAt(5, 2)).filter((id) => id.startsWith("key:")),
    ).toEqual([]);
  });

  it("weighs the C-major chord through measure 4 again once the B of the G-major chord moves on in its line", () => {
    expect(reconsideredIdsAt(eventAt(5, 1))).toContain("chord:0:C");
  });
});

describe("reconsideredByNotes on an unlikely dominant", () => {
  /** A G-major chord found unlikely over the second beat, in C major heard from the first, with the given note struck on the third beat. */
  function reconsideredWith(name: string): readonly string[] {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [{ name: "C4", length: 0.25 }] },
      { at: 0.25, notes: [{ name: "G3", length: 0.25 }] },
      { at: 0.5, notes: [{ name, length: 0.25 }] },
    ];
    const dominant: Hypothesis = {
      ...chordForTest("chord:1:G", [1, 2]),
      chord: chord("G"),
      status: "Unlikely",
      reasons: [
        { condition: unlikelyConditions.Chord, isMet: false, noteIds: [] },
      ],
    };
    const hypotheses = new Map<string, Hypothesis>([
      ["key", keyForTest("key", [0, undefined])],
      [dominant.id, dominant],
    ]);
    return reconsideredByNotes(
      heardUpTo(observe(stepsOf(events)), 2),
      hypotheses,
      "key",
    ).map((each) => each.id);
  }

  it("weighs the dominant again when the root of its tonic is struck as it ends", () => {
    expect(reconsideredWith("C4")).toEqual(["chord:1:G"]);
  });

  it("leaves the dominant as it was when anything else is struck", () => {
    expect(reconsideredWith("A3")).toEqual([]);
  });
});

describe("settledBefore", () => {
  it("settles nothing before any phrase is heard to its cadence", () => {
    expect(
      settledBefore(snapshots[eventAt(3, 1)]?.hypotheses ?? new Map()),
    ).toBe(0);
  });

  it("settles the antecedent of Clementi's parallel period once the consequent is heard to its cadence", () => {
    expect(settledBefore(snapshots.at(-1)?.hypotheses ?? new Map())).toBe(
      eventAt(5, 1),
    );
  });
});
