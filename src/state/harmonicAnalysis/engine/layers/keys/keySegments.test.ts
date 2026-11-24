import { describe, expect, it } from "vitest";
import {
  heardSegmentOf,
  keySegmentationOf,
} from "#state/harmonicAnalysis/engine/layers/keys/keySegments.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const maskOf = (...pitchClasses: readonly number[]) =>
  pitchClasses.reduce((mask, pitchClass) => mask | (1 << pitchClass), 0);

/** Four-four at 100 quarter notes a minute, so that a half note lasts 1.2 seconds and is the segment. The second of its three measures has no note begun in it. */
const passage = observe(
  stepsOf([
    {
      at: 0,
      notes: [
        { name: "C4", length: 0.5 },
        { name: "E4", length: 0.25 },
      ],
    },
    { at: 0.25, notes: [{ name: "G4", length: 0.25 }] },
    { at: 0.5, notes: [{ name: "D4", length: 1 }] },
    { at: 2.5, notes: [{ name: "F4", length: 0.25 }] },
  ]),
);

describe("keySegmentationOf", () => {
  it("cuts every measure into half notes, the one with no note begun in it too", () => {
    expect(keySegmentationOf(passage).starts).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
  });

  it("reads the seconds per whole note from the tempo", () => {
    expect(keySegmentationOf(passage).secondsPerWhole).toBe(2.4);
  });

  it("places each event in its segment", () => {
    expect(keySegmentationOf(passage).segmentOfEvent).toEqual([0, 0, 1, 5]);
  });

  it("joins a short opening segment to the next", () => {
    const steps = stepsOf([
      { at: 0, notes: [{ name: "G4", length: 0.125 }] },
      { at: 0.125, notes: [{ name: "C4", length: 1 }] },
    ]).map((step, index) => ({
      ...step,
      measureStart: index === 0 ? 0 : 0.125,
    }));
    expect(keySegmentationOf(observe(steps)).starts).toEqual([0, 0.625]);
  });

  it("groups measures when the measure lasts no more than a second", () => {
    const steps = stepsOf(
      [0, 1, 2, 3, 4].map((at) => ({
        at,
        notes: [{ name: "C4", length: 1 }],
      })),
    ).map((step) => ({ ...step, bpm: 400 }));
    expect(keySegmentationOf(observe(steps)).starts).toEqual([0, 2, 4]);
  });
});

describe("heardSegmentOf", () => {
  describe("in the latest event's segment", () => {
    it("leaves out notes not yet begun", () => {
      expect(heardSegmentOf(heardUpTo(passage, 0), 0).pitchClasses).toBe(
        maskOf(0, 4),
      );
    });

    it("cuts the segment at the end of the latest event", () => {
      expect(heardSegmentOf(heardUpTo(passage, 0), 0).seconds).toBeCloseTo(0.6);
    });

    it("ends the latest event with the shortest note begun at it", () => {
      expect(heardSegmentOf(heardUpTo(passage, 3), 5).seconds).toBeCloseTo(0.6);
    });
  });

  describe("in an earlier segment", () => {
    it("counts a held note in each segment it sounds in", () => {
      expect(heardSegmentOf(heardUpTo(passage, 3), 2).pitchClasses).toBe(
        maskOf(2),
      );
    });

    it("gives the whole segment's length", () => {
      expect(heardSegmentOf(heardUpTo(passage, 3), 3).seconds).toBeCloseTo(1.2);
    });

    it("counts no pitch class once every note has ended", () => {
      expect(heardSegmentOf(heardUpTo(passage, 3), 3).pitchClasses).toBe(0);
    });

    it("takes the lowest of its notes as its bass", () => {
      expect(heardSegmentOf(heardUpTo(passage, 3), 0).bassPitchClass).toBe(0);
    });

    it("has no bass once every note has ended", () => {
      expect(
        heardSegmentOf(heardUpTo(passage, 3), 3).bassPitchClass,
      ).toBeUndefined();
    });
  });

  it("gives a segment after the latest event's nothing", () => {
    expect(heardSegmentOf(heardUpTo(passage, 2), 2).seconds).toBe(0);
  });
});
