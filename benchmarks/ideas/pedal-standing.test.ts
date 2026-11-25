import { describe, expect, it } from "vitest";
import { VersionedMap } from "#state/harmonicAnalysis/engine/collections/versionedMap.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  HeldChordHypothesis,
  Hypothesis,
  PedalHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { heldHarmony } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { pedalPoint } from "#state/harmonicAnalysis/patterns/embellishment.ts";
import { falsePedalsOf, pedalStandingOf } from "./pedal-standing";

/** Events a quarter note apart, in measures of a whole note. */
const ONSETS = Array.from({ length: 16 }, (_, index) => index / 4);

/** A pedal on G through the second measure. */
const ON_G = { pitchClass: 7, start: 1, end: 2, measure: 2 };

function pedalTone(
  [start, end]: readonly [number, number],
  overrides: Partial<PedalHypothesis> = {},
): PedalHypothesis {
  return {
    ...keyForTest(`pedal:${start}`, [start, end]),
    kind: "Pedal",
    layer: "Melody",
    pattern: pedalPoint,
    noteIds: [1],
    chord: chord("G"),
    pitchClass: 7,
    ...overrides,
  };
}

const heldOn = (root: string): HeldChordHypothesis => ({
  ...chordForTest("held", [4, 8]),
  kind: "HeldChord",
  pattern: heldHarmony,
  chord: chord(root),
  bassMember: 0,
  givesWay: false,
});

const readingOf = (hypotheses: readonly Hypothesis[]) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  likelihoods: new Map<string, number>(),
  rankings: {},
});

describe("pedalStandingOf", () => {
  it("finds a pedal point on the same pitch within the span named", () => {
    expect(pedalStandingOf(ON_G, readingOf([pedalTone([5, 8])]), ONSETS)).toBe(
      "Named",
    );
  });

  it("finds a pedal point on another pitch never named", () => {
    expect(
      pedalStandingOf(
        ON_G,
        readingOf([pedalTone([5, 8], { pitchClass: 0 })]),
        ONSETS,
      ),
    ).toBe("NeverNamed");
  });

  it("finds a pedal point outside the span never named", () => {
    expect(pedalStandingOf(ON_G, readingOf([pedalTone([9, 12])]), ONSETS)).toBe(
      "NeverNamed",
    );
  });

  it("finds a closed pedal point set aside", () => {
    expect(
      pedalStandingOf(
        ON_G,
        readingOf([pedalTone([5, 8], { status: "Closed" })]),
        ONSETS,
      ),
    ).toBe("SetAside");
  });

  it("does not count a pedal point closed with no end before the span", () => {
    const record = new VersionedMap<Hypothesis>();
    const open = pedalTone([0, 8], { end: undefined, status: "Open" });
    record.record(0, [[open.id, open]]);
    record.record(2, [[open.id, { ...open, status: "Closed" }]]);
    record.record(8, []);
    const reading = { ...readingOf([]), hypotheses: record.asOf(8) };
    expect(pedalStandingOf(ON_G, reading, ONSETS)).toBe("NeverNamed");
  });

  it("finds a harmony held on the pedal's pitch, taken by the likeliest way of hearing, preferred", () => {
    expect(pedalStandingOf(ON_G, readingOf([heldOn("G")]), ONSETS)).toBe(
      "HeldPreferred",
    );
  });

  it("finds a held harmony the likeliest way does not take offered", () => {
    expect(
      pedalStandingOf(
        ON_G,
        readingOf([
          chordForTest("c", [4, 8]),
          { ...heldOn("G"), restsOn: ["c"] },
        ]),
        ONSETS,
      ),
    ).toBe("HeldOffered");
  });

  it("does not count a harmony held on another root", () => {
    expect(pedalStandingOf(ON_G, readingOf([heldOn("C")]), ONSETS)).toBe(
      "NeverNamed",
    );
  });
});

describe("pedalStandingOf over the music the pedal decorates", () => {
  it("finds a pedal tone over less than half of it named in part only", () => {
    expect(pedalStandingOf(ON_G, readingOf([pedalTone([4, 5])]), ONSETS)).toBe(
      "Partly",
    );
  });

  it("finds a pedal tone over all of the stretch where the expert's chords leave the pedal out named", () => {
    expect(
      pedalStandingOf(ON_G, readingOf([pedalTone([6, 8])]), ONSETS, [[1.5, 2]]),
    ).toBe("Named");
  });

  it("finds one over less than half of that stretch named in part only", () => {
    expect(
      pedalStandingOf(ON_G, readingOf([pedalTone([4, 6])]), ONSETS, [[1.5, 2]]),
    ).toBe("Partly");
  });
});

describe("falsePedalsOf", () => {
  it("gives the onsets of live pedal points on pitches no expert holds there", () => {
    expect(
      falsePedalsOf(
        [ON_G],
        readingOf([pedalTone([5, 8]), pedalTone([12, 14], { id: "late" })]),
        ONSETS,
      ),
    ).toEqual([3]);
  });
});
