import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  expectationsHeard,
  type HeardExpectation,
  isAnsweredAt,
  isLeftOpenAt,
} from "#state/harmonicAnalysis/engine/expectationsHeard.ts";
import {
  likeliestWayOfHearing,
  wayOfHearingThrough,
} from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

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
const rivalKey = rankings.Key?.alternatives[0]?.id ?? "";
const inCMajorThroughout = wayOfHearingThrough(rankings, rivalKey) ?? likeliest;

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
    expect(find(heardIn(likeliest), DOMINANT)?.answer?.outcome).toBe("Met");
  });

  it("leaves out what a Roman numeral in another key than the one taken expects", () => {
    expect(find(heardIn(inCMajorThroughout), DOMINANT)).toBeUndefined();
  });

  it("leaves out the expectations of readings that were ruled out", () => {
    expect(find(heardIn(likeliest), RULED_OUT)).toBeUndefined();
  });

  it("lists the expectations in the order they were raised", () => {
    const from = heardIn(likeliest).map((each) => each.expectation.from);
    expect(from).toEqual([...from].sort((first, second) => first - second));
  });
});

describe("isLeftOpenAt", () => {
  const dominant = find(heardIn(likeliest), DOMINANT);

  it("holds from the event that raises the expectation", () => {
    expect(dominant && isLeftOpenAt(dominant, M7_DOMINANT)).toBe(true);
  });

  it("fails from the event that answers it", () => {
    expect(dominant && isLeftOpenAt(dominant, M8)).toBe(false);
  });
});

describe("isAnsweredAt", () => {
  it("holds at the event that answers the expectation", () => {
    const dominant = find(heardIn(likeliest), DOMINANT);
    expect(dominant && isAnsweredAt(dominant, M8)).toBe(true);
  });
});
