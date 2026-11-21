import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import {
  type Harmony,
  noReaches,
  type Reaches,
  reachesAfter,
} from "#state/harmonicAnalysis/engine/answerReach.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { unlikelyConditions } from "#state/harmonicAnalysis/engine/ranking.ts";
import {
  reconsideredAtCadence,
  reconsideredByNotes,
  reconsideredByOpening,
} from "#state/harmonicAnalysis/engine/reevaluation.ts";
import {
  everyOfKind,
  Revision,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { settledBefore } from "#state/harmonicAnalysis/engine/settledBefore.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";
import { phrase } from "#state/harmonicAnalysis/patterns/cadence.ts";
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

/** The ids of the unlikely hypotheses that the notes of the event bear on, given the hypotheses and reaches before it. */
function reconsideredIdsAt(eventIndex: number): readonly string[] {
  const before = snapshots[eventIndex - 1];
  return reconsideredByNotes(
    heardUpTo(observations, eventIndex),
    before?.hypotheses ?? new Map(),
    snapshots[eventIndex]?.reaches ?? noReaches(),
  ).map((each) => each.id);
}

describe("reconsideredByNotes on the opening of Clementi's Sonatina", () => {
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
      noReaches(),
    ).map((each) => each.id);
  }

  it("weighs the dominant again when the root of its tonic is struck as it ends", () => {
    expect(reconsideredWith("C4")).toEqual(["chord:1:G"]);
  });

  it("leaves the dominant as it was when anything else is struck", () => {
    expect(reconsideredWith("A3")).toEqual([]);
  });
});

describe("reconsideredByNotes on an unlikely seventh chord whose seventh waits in its line", () => {
  /**
   * C⁷ found unlikely over measure 3, with its seventh B♭ on top, heard as F major in measures 4 and 5 and G major from measure 6, one event a measure.
   * The B♭ is held until its line goes on with an A in the given measure, since a line is not kept across a long silence
   * (Temperley, The Cognition of Basic Musical Structures, p. 101).
   */
  function reconsideredWithAIn(measure: number): readonly string[] {
    const events: readonly TestEvent[] = Array.from(
      { length: measure },
      (_, index) => ({
        at: index,
        notes: [
          ...(index === 2 ? [{ name: "Bb4", length: measure - 3 }] : []),
          ...(index === measure - 1 ? [{ name: "A4", length: 1 }] : []),
          { name: "C3", length: 1, hand: "LeftHand" as const },
        ],
      }),
    );
    const seventhChord: Hypothesis = {
      ...chordForTest("chord:2:C7", [2, 3]),
      chord: chord("C", "DominantSeventh"),
      status: "Unlikely",
      reasons: [
        { condition: unlikelyConditions.Chord, isMet: false, noteIds: [] },
      ],
    };
    const observed = observe(stepsOf(events));
    let reaches: Reaches = noReaches();
    for (let event = 0; event < measure - 1; event++)
      reaches = reachesAfter(
        reaches,
        heardUpTo(observed, event),
        harmoniesHeardBy(event),
      );
    return reconsideredByNotes(
      heardUpTo(observed, measure - 1),
      new Map([[seventhChord.id, seventhChord]]),
      reaches,
    ).map((each) => each.id);
  }

  /** C⁷ from event 2, F from event 3, and G from event 5, as heard by the event. */
  function harmoniesHeardBy(event: number): readonly Harmony[] {
    const harmonies: readonly Harmony[] = [
      { chord: chord("C", "DominantSeventh"), from: 2, to: 3 },
      { chord: chord("F"), from: 3, to: 5 },
      { chord: chord("G"), from: 5, to: undefined },
    ];
    return harmonies
      .filter((each) => each.from <= event)
      .map((each) =>
        each.to !== undefined && each.to <= event
          ? each
          : { ...each, to: undefined },
      );
  }

  it("weighs the chord again when the seventh is followed under the harmony that follows", () => {
    expect(reconsideredWithAIn(4)).toEqual(["chord:2:C7"]);
  });

  it("weighs the chord again when the seventh is followed as the harmony after that begins", () => {
    expect(reconsideredWithAIn(6)).toEqual(["chord:2:C7"]);
  });

  it("leaves the chord as it was when the seventh is followed after the harmony that begins after the next", () => {
    expect(reconsideredWithAIn(7)).toEqual([]);
  });

  it("leaves the chord as it was when its seventh in measure 3 is followed only in measure 25, as in K280/2", () => {
    expect(reconsideredWithAIn(25)).toEqual([]);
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

  it("finds the phrases of the latest cadence among those settled", () => {
    const revision = new Revision(snapshots.at(-1)?.hypotheses ?? new Map());
    revision.settle(
      everyOfKind(revision, "Phrase")
        .filter((each) => each.end !== undefined)
        .map((each) => each.id),
    );
    expect(settledBefore(new Revision(revision))).toBe(eventAt(5, 1));
  });
});

describe("reconsideredAtCadence on an outranked phrase", () => {
  /** A phrase from event 0 to a goal chord at event 8, outranked, and a later phrase heard to its cadence at the latest event. */
  const reconsideredIdsWithHindsightFrom = (horizon: number) => {
    const earlier = {
      ...chordForTest("phrase:0:8", [0, undefined], ["cadence:8"]),
      kind: "Phrase",
      pattern: phrase,
      goal: 8,
      status: "Unlikely",
      reasons: [
        {
          condition: unlikelyConditions.Phrase,
          isMet: false,
          isFinding: true,
          noteIds: [],
        },
      ],
      cadenceIds: ["cadence:8"],
    } as unknown as Hypothesis;
    const later = {
      ...chordForTest("phrase:10:30", [10, 32]),
      kind: "Phrase",
      pattern: phrase,
      goal: 30,
      cadenceIds: [],
    } as unknown as Hypothesis;
    const hypotheses = new Map<string, Hypothesis>([
      [earlier.id, earlier],
      [later.id, later],
    ]);
    return reconsideredAtCadence(
      hypotheses,
      new Map(),
      [{ id: later.id, from: 10, to: 32 }],
      horizon,
    ).map((each) => each.id);
  };

  it("weighs the phrase again while its goal lies within the hindsight", () => {
    expect(reconsideredIdsWithHindsightFrom(8)).toEqual(["phrase:0:8"]);
  });

  it("leaves the phrase as it was once its goal lies before the hindsight", () => {
    expect(reconsideredIdsWithHindsightFrom(9)).toEqual([]);
  });
});

describe("reconsideredByOpening", () => {
  /** A D-minor chord read as ending at the fourth event and found unlikely, with a chord of the given root opened at the given event. */
  function reconsideredWith(root: string, start: number): readonly string[] {
    const ending: Hypothesis = {
      ...chordForTest("chord:0-4:Dm", [0, 4]),
      chord: chord("D", "Minor"),
      status: "Unlikely",
      reasons: [
        { condition: unlikelyConditions.Chord, isMet: false, noteIds: [] },
      ],
    };
    const opened = {
      ...chordForTest(`chord:${start}:${root}`, [start, undefined]),
      chord: chord(root),
    };
    return reconsideredByOpening(new Map([[ending.id, ending]]), [opened]).map(
      (each) => each.id,
    );
  }

  it("weighs the chord again when another chord opens where it ends", () => {
    expect(reconsideredWith("C", 4)).toEqual(["chord:0-4:Dm"]);
  });

  it("leaves the chord as it was when the chord opened begins elsewhere", () => {
    expect(reconsideredWith("C", 5)).toEqual([]);
  });
});
