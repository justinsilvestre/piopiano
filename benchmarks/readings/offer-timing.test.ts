import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { chordOfNumeral } from "../references/chord-of-numeral";
import type { AgreedStretch } from "./agreed-readings";
import { offerTimingsOf, summedTimings } from "./offer-timing";
import { keyLeftAt } from "./rankings-for-test";

const EVENTS = {
  onsets: [0, 0.25, 0.5, 0.75],
  beats: [0.25, 0.25, 0.25, 0.25],
};

const tonic = (end: number): AgreedStretch => ({
  onset: 0,
  end,
  target: {
    layer: "Chord",
    key: key("C"),
    chord: chordOfNumeral("I", key("C")),
  },
  reading: "I in C major",
});

/** Four snapshots, with a live C-major chord from event 0 in those from the given event on, or in none. */
function snapshotsOfferingFrom(first: number | undefined) {
  return EVENTS.onsets.map((_, index) => {
    const hypotheses: Hypothesis[] =
      first !== undefined && index >= first
        ? [chordForTest("c", [0, undefined])]
        : [];
    return {
      hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
      rankings: {},
    };
  });
}

const timingsOf = (first: number | undefined, end = 1) =>
  offerTimingsOf([tonic(end)], snapshotsOfferingFrom(first), EVENTS).chord;

describe("offerTimingsOf", () => {
  it("counts a reading offered at the stretch's first event", () => {
    expect(timingsOf(0).ByFirstEvent).toBe(1);
  });

  it("counts a reading offered within a beat after the first event", () => {
    expect(timingsOf(1).WithinBeat).toBe(1);
  });

  it("counts a reading offered later in the stretch by its end", () => {
    expect(timingsOf(3).ByEnd).toBe(1);
  });

  it("counts a reading offered only after the stretch has ended as later", () => {
    expect(timingsOf(3, 0.5).Later).toBe(0.5);
  });

  it("counts a reading no snapshot offers as never offered", () => {
    expect(timingsOf(undefined).Never).toBe(1);
  });

  it("counts the stretch's time", () => {
    expect(timingsOf(0).time).toBe(1);
  });

  it("counts no chord time for a stretch of key", () => {
    const stretch = {
      ...tonic(1),
      target: { ...tonic(1).target, layer: "Key" as const },
    };
    expect(
      offerTimingsOf([stretch], snapshotsOfferingFrom(0), EVENTS).chord.time,
    ).toBe(0);
  });

  it("counts a key that falls beyond its margin over the whole stretch as never offered", () => {
    const stretch: AgreedStretch = {
      onset: 0.5,
      end: 1,
      target: { layer: "Key", key: key("C"), chord: undefined },
      reading: "C major",
    };
    const snapshots = EVENTS.onsets.map(() => ({
      hypotheses: new Map([["k", keyForTest("k", [0, undefined])]]),
      rankings: keyLeftAt("k", 2),
    }));
    expect(offerTimingsOf([stretch], snapshots, EVENTS).key.Never).toBe(0.5);
  });
});

describe("summedTimings", () => {
  it("adds each figure", () => {
    expect(summedTimings([timingsOf(0), timingsOf(0)]).ByFirstEvent).toBe(2);
  });
});
