import { describe, expect, it } from "vitest";
import { steps } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaSteps.ts";
import { analyse } from "#state/harmonicAnalysis/engine/engine.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  cadenceFallsOf,
  eventsWithoutReading,
  failsToFall,
  notesNeverResolved,
  withinKey,
} from "#state/harmonicAnalysis/engine/output/checksOfInstability.ts";
import { wayOfHearingThrough } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";

/**
 * The opening of Clementi's Sonatina as heard at its last note, in the way of hearing that takes G major, which is offered beside C major:
 * a half cadence in C major in measure 4, and in measure 8 a perfect authentic cadence in G major beside a half cadence in C major.
 */
const observations = observe(steps);
const last = analyse(observations).at(-1);
if (last === undefined) throw new Error("The passage has no events.");
const way = wayOfHearingThrough(last.rankings, "key:0:G");
if (way === undefined) throw new Error("G major is not offered.");
const falls = cadenceFallsOf(last, way);
const [half, measureEight] = falls;
/** The fall at measure 8, taken at the perfect authentic cadence in G major that its phrase ends with beside the half cadence in C major. */
const authenticInG = last.hypotheses.get(
  "cadence:numeral:chord:45:G:G:Authentic",
);
const authentic =
  measureEight !== undefined && authenticInG?.kind === "Cadence"
    ? { ...measureEight, cadence: authenticInG }
    : undefined;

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
  // Kostka, Payne & Almén, pp. 298–299: a cadence in a new key may be heard as a modulation or as a tonicization, so the phrase of measures 5 to 8 ends with the perfect authentic cadence in G major and with the half cadence in C major on the same goal.
  it("lists a cadence for each phrase of the way of hearing, in the order of their goals", () => {
    expect(falls.map((fall) => fall.goal)).toEqual([18, 45]);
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
