import { describe, expect, it } from "vitest";
import { isDominantGoingStraightOn } from "#state/harmonicAnalysis/engine/layers/cadences/dominantGoingOn.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

/** A quarter-note tonic on the last beat of the first measure, then V on the downbeat, lasting the given length, with its top note lasting the other, then vi. */
function passage(
  dominantLength: number,
  topLength: number,
): readonly TestEvent[] {
  const bass = { name: "A2", length: 0.25, hand: "LeftHand" } as const;
  const top = { name: "C5", length: 0.25 };
  const after =
    dominantLength === topLength
      ? [{ at: 1 + dominantLength, notes: [bass, top] }]
      : [
          { at: 1 + dominantLength, notes: [bass] },
          { at: 1 + topLength, notes: [top] },
        ];
  return [
    {
      at: 0.75,
      notes: [
        { name: "C3", length: 0.25, hand: "LeftHand" },
        { name: "C5", length: 0.25 },
      ],
    },
    {
      at: 1,
      notes: [
        { name: "G2", length: dominantLength, hand: "LeftHand" },
        { name: "D5", length: topLength },
      ],
    },
    ...after,
    { at: 2, notes: [{ name: "E5", length: 0.25 }] },
  ];
}

/** Whether a cadence of the kind, on the V at event 1 of the passage, ending at event 2, goes straight on, once the whole passage is heard. */
function isGoingOn(
  events: readonly TestEvent[],
  cadence: "Half" | "Authentic" = "Half",
): boolean {
  const observations = observe(stepsOf(events));
  const heard = heardUpTo(observations, observations.events.length - 1);
  return isDominantGoingStraightOn(heard, {
    cadence,
    goalStart: 1,
    goalEnd: 2,
  });
}

describe("isDominantGoingStraightOn", () => {
  it("finds a half cadence's V going straight on where it moves on within its beat and the melody moves with it", () => {
    expect(isGoingOn(passage(0.125, 0.125))).toBe(true);
  });

  it("finds a V that lasts past its beat not going straight on", () => {
    expect(isGoingOn(passage(0.5, 0.5))).toBe(false);
  });

  it("finds a V under which the melody pauses not going straight on", () => {
    expect(isGoingOn(passage(0.125, 0.5))).toBe(false);
  });

  it("finds the V of an authentic cadence not going straight on, since it is the cadence's goal only as a half cadence", () => {
    expect(isGoingOn(passage(0.125, 0.125), "Authentic")).toBe(false);
  });

  it("finds a V that has not yet ended not going straight on", () => {
    const observations = observe(stepsOf(passage(0.125, 0.125)));
    expect(
      isDominantGoingStraightOn(heardUpTo(observations, 1), {
        cadence: "Half",
        goalStart: 1,
        goalEnd: undefined,
      }),
    ).toBe(false);
  });
});
