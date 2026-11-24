import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { chords } from "#state/harmonicAnalysis/engine/chordsForTest.ts";
import {
  analyse,
  type Snapshot,
} from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  expectationsHeard,
  type HeardExpectation,
  isAnsweredAt,
  isLeftOpenAt,
} from "#state/harmonicAnalysis/engine/expectations/expectationsHeard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { TestEvent } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import {
  likeliestWayOfHearing,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";

const observations = observe(steps);
const snapshots = analyse(observations);

function eventAt(measure: number, beat: number): number {
  return observations.events.findIndex(
    (event) =>
      event.measureNumber === measure &&
      event.onset === event.measureStart + (beat - 1) / 4,
  );
}

const last = snapshots.at(-1) ?? snapshots[0];
if (last === undefined) throw new Error("The passage has no events.");
const { expectations, hypotheses, rankings } = last;
const likeliest = likeliestWayOfHearing(rankings);
/** The way of hearing that takes G major, which is offered beside C major. */
const inGMajor = wayOfHearingThrough(rankings, "key:0:G") ?? likeliest;

const heardIn = (way: typeof likeliest) =>
  expectationsHeard(expectations, hypotheses, way);
const find = (held: readonly HeardExpectation[], id: string) =>
  held.find((each) => each.expectation.id === id);

/** The dominant of G major in measure 7, which the tonic of measure 8 follows. */
const DOMINANT = "dominant-resolves:numeral:chord:43:D:G";
/** The B of measure 3 heard as a passing tone, which the C after it ruled out. */
const RULED_OUT = "left:melody:17:Passing:17";
const M7_DOMINANT = eventAt(7, 4);
const M8 = eventAt(8, 1);

describe("expectationsHeard", () => {
  it("holds what a Roman numeral of the way of hearing leads a listener to expect", () => {
    expect(find(heardIn(inGMajor), DOMINANT)?.answer?.outcome).toBe("Met");
  });

  it("leaves out what a Roman numeral in another key than the one taken expects", () => {
    expect(find(heardIn(likeliest), DOMINANT)).toBeUndefined();
  });

  it("leaves out the expectations of readings that were ruled out", () => {
    expect(find(heardIn(likeliest), RULED_OUT)).toBeUndefined();
  });

  it("lists the expectations in the order they were raised", () => {
    const from = heardIn(likeliest).map((each) => each.expectation.from);
    expect(from).toEqual([...from].sort((first, second) => first - second));
  });
});

/** The melody in quarter notes over a C held in the bass. */
function overC(...names: readonly string[]): readonly TestEvent[] {
  return names.map((name, index) => ({
    at: index / 4,
    notes: [
      { name, length: 0.25 },
      ...(index === 0
        ? [{ name: "C3", length: names.length / 4, hand: "LeftHand" as const }]
        : []),
    ],
  }));
}

/** What the likeliest way of hearing holds of the expectation once the whole passage is heard, with the given readings closed. */
function heldAfter(
  events: readonly TestEvent[],
  id: string,
  ...closedIds: readonly string[]
): HeardExpectation | undefined {
  const { expectations, hypotheses, rankings } = snapshotsOf(events).at(
    -1,
  ) as Snapshot;
  const closed = closedIds.flatMap((each) => {
    const hypothesis = hypotheses.get(each);
    return hypothesis === undefined
      ? []
      : [[each, { ...hypothesis, status: "Closed" as const }] as const];
  });
  return find(
    expectationsHeard(
      expectations,
      new Map([...hypotheses, ...closed]),
      likeliestWayOfHearing(rankings),
    ),
    id,
  );
}

describe("expectationsHeard of a reading closed by going against its own definition", () => {
  const I = ["C3", "E4", "G4", "C5"];
  const IV = ["F3", "F4", "A4", "C5"];

  // The engine hears a note left by leap as an escape tone, so that reading is ruled out here by hand.
  it("holds what a passing tone left by leap expected, gone against", () => {
    expect(
      heldAfter(
        overC("C5", "D5", "E5", "F5", "C5"),
        "left:melody:4:Passing:4",
        "melody:4:IncompleteNeighbor",
      )?.answer?.outcome,
    ).toBe("GoneAgainst");
  });

  it("leaves it out where the way of hearing takes another reading of the note", () => {
    expect(
      heldAfter(overC("C5", "D5", "E5", "F5", "C5"), "left:melody:4:Passing:4"),
    ).toBeUndefined();
  });

  it("holds what a progression broken off expected, gone against", () => {
    expect(
      heldAfter(
        chords(I, IV, I),
        "tonic-subdominant-dominant-tonic:progression:TonicSubdominantDominantTonic:numeral:chord:0:C:C",
      )?.answer?.outcome,
    ).toBe("GoneAgainst");
  });
});

describe("isLeftOpenAt", () => {
  const dominant = find(heardIn(inGMajor), DOMINANT);

  it("holds from the event that raises the expectation", () => {
    expect(dominant && isLeftOpenAt(dominant, M7_DOMINANT)).toBe(true);
  });

  it("fails from the event that answers it", () => {
    expect(dominant && isLeftOpenAt(dominant, M8)).toBe(false);
  });
});

describe("isAnsweredAt", () => {
  it("holds at the event that answers the expectation", () => {
    const dominant = find(heardIn(inGMajor), DOMINANT);
    expect(dominant && isAnsweredAt(dominant, M8)).toBe(true);
  });
});
