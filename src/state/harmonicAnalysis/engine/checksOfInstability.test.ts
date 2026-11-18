import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatinaSteps.ts";
import {
  cadenceFallsOf,
  eventsWithoutReading,
  failsToFall,
  notesNeverResolved,
  withinKey,
} from "#state/harmonicAnalysis/engine/checksOfInstability.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { wayOfHearingThrough } from "#state/harmonicAnalysis/engine/wayOfHearing.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";

/**
 * The opening of Clementi's Sonatina as heard at its last note, in the way of hearing that takes G major, which is offered beside C major:
 * a half cadence in C major in measure 4 and a perfect authentic cadence in G major in measure 8.
 */
const observations = observe(steps);
const last = analyse(observations).at(-1);
if (last === undefined) throw new Error("The passage has no events.");
const way = wayOfHearingThrough(last.rankings, "key:0:G");
if (way === undefined) throw new Error("G major is not offered.");
const falls = cadenceFallsOf(last, way);
const [half, authentic] = falls;

describe("withinKey", () => {
  it("adds the chord's distance to the notes', leaving out the key's", () => {
    expect(
      withinKey({
        key: { items: [], sum: 7 },
        chord: { items: [], sum: 5 },
        notes: { items: [], sum: 1 },
        total: 13,
      }),
    ).toBe(6);
  });

  it("is absent where no chord is heard", () => {
    expect(
      withinKey({
        key: { items: [], sum: 0 },
        chord: undefined,
        notes: undefined,
        total: 0,
      }),
    ).toBeUndefined();
  });
});

describe("cadenceFallsOf", () => {
  it("lists the cadences that end the phrases of the way of hearing, in order", () => {
    expect(falls.map((fall) => fall.cadence.cadence)).toEqual([
      "Half",
      "Authentic",
    ]);
  });

  it("finds the music at rest within its key at the goal of the perfect authentic cadence", () => {
    expect(authentic?.atGoal).toBe(0);
  });

  it("finds the music away from rest just before that goal", () => {
    expect(authentic?.before).toBeGreaterThan(0);
  });

  it("finds the music away from rest at the goal of the half cadence", () => {
    expect(half?.atGoal).toBeGreaterThanOrEqual(5);
  });
});

describe("failsToFall", () => {
  it("fails for an authentic cadence that brings the music nearer to rest", () => {
    expect(authentic && failsToFall(authentic)).toBe(false);
  });

  it("holds for an authentic cadence whose goal is no nearer to rest than the event before", () => {
    expect(
      authentic && failsToFall({ ...authentic, atGoal: 6, before: 6 }),
    ).toBe(true);
  });

  it("fails for a half cadence, which is not expected to come to rest", () => {
    expect(half && failsToFall(half)).toBe(false);
  });
});

describe("notesNeverResolved", () => {
  it("lists the notes outside their chord that their lines left by leap", () => {
    expect(
      notesNeverResolved(last, way).map(
        (id) => observations.notes[id]?.spelling.letter,
      ),
    ).toEqual(["B"]);
  });
});

describe("eventsWithoutReading", () => {
  it("is empty where every event has a chord and a key", () => {
    expect(eventsWithoutReading(last, way)).toEqual([]);
  });

  it("lists the events for which a way of hearing takes no chord", () => {
    expect(eventsWithoutReading(last, { ...way, Chord: [] })).toHaveLength(
      observations.events.length,
    );
  });
});
