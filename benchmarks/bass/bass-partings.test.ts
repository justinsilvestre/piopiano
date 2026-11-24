import { describe, expect, it } from "vitest";
import {
  bassForTest,
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { bassPartingsOf } from "./bass-partings";
import type { BassStretch } from "./bass-stretches";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];
const C_MAJOR_KEY = {
  tonic: { letter: "C", alter: 0 },
  mode: "Major",
} as const;

/** Both experts name I6 in C major, over E, for the whole measure. */
const STRETCH: BassStretch = {
  onset: 0,
  end: 1,
  key: C_MAJOR_KEY,
  chord: {
    root: { letter: "C", alter: 0 },
    quality: "Major",
    hasSeventh: false,
    inversion: 1,
  },
  inversion: 1,
  reading: "I6 in C major",
};

const NOTES = [
  { pitchClass: 0, midi: 48, spelling: { letter: "C", alter: 0 } },
  { pitchClass: 4, midi: 52, spelling: { letter: "E", alter: 0 } },
];

/** The engine prefers the given chord over the given member, with a bass on C3, and offers whatever other hypotheses are given. */
function snapshotOf(
  heard: Readonly<{ chord: string; member: number }>,
  ...others: readonly Hypothesis[]
) {
  const hypotheses = [
    keyForTest("k", [0, undefined]),
    {
      ...chordForTest("c", [0, undefined]),
      chord: chord(heard.chord),
      basses: [{ from: 0, noteId: 0, member: heard.member, realNoteId: 0 }],
    },
    bassForTest("b", [0, undefined]),
    ...others,
  ];
  const best = (id: string) => ({
    best: [{ id, from: 0, to: 4 }],
    alternatives: [],
    margin: 2,
  });
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map<string, number>(),
    rankings: { Key: best("k"), Chord: best("c"), Bass: best("b") },
    heard: { observations: { notes: NOTES } },
  };
}

const measured = (
  heard: Readonly<{ chord: string; member: number }>,
  ...others: readonly Hypothesis[]
) => {
  const snapshot = snapshotOf(heard, ...others);
  return bassPartingsOf([STRETCH], Array(4).fill(snapshot), EVENT_ONSETS);
};

const bassOnE: Hypothesis = {
  ...bassForTest("e", [0, undefined]),
  noteId: 1,
};

describe("bassPartingsOf", () => {
  it("counts the time the experts name the chord and its bass", () => {
    expect(measured({ chord: "C", member: 0 }).figures.shared).toBe(1);
  });

  it("counts no further time where the engine prefers another chord", () => {
    expect(measured({ chord: "G", member: 0 }).figures.preferred).toBe(0);
  });

  it("finds no parting where the engine prefers another chord", () => {
    expect(measured({ chord: "G", member: 0 }).partings).toHaveLength(0);
  });

  it("counts the time the engine prefers the chord", () => {
    expect(measured({ chord: "C", member: 0 }).figures.preferred).toBe(1);
  });

  it("counts the time the engine has the same member in the bass", () => {
    expect(measured({ chord: "C", member: 1 }).figures.sameBass).toBe(1);
  });

  it("finds no parting where the engine has the same member in the bass", () => {
    expect(measured({ chord: "C", member: 1 }).partings).toHaveLength(0);
  });

  it("finds a parting for each event where the engine has another member in the bass", () => {
    expect(measured({ chord: "C", member: 0 }).partings).toHaveLength(4);
  });

  it("gives the time of a parting", () => {
    expect(
      measured({ chord: "C", member: 0 }).partings.map(
        ({ onset, end }) => end - onset,
      ),
    ).toEqual([0.25, 0.25, 0.25, 0.25]);
  });

  it("says what the experts have in the bass", () => {
    expect(measured({ chord: "C", member: 0 }).partings[0]?.expertBass).toBe(
      "E",
    );
  });

  it("says what member the engine has in the bass", () => {
    expect(measured({ chord: "C", member: 0 }).partings[0]?.engineMember).toBe(
      "the root, C",
    );
  });

  it("names the bass note the engine takes", () => {
    expect(measured({ chord: "C", member: 0 }).partings[0]?.engineBass).toBe(
      "C3",
    );
  });

  it("counts the time of the parting under its standing", () => {
    expect(
      measured({ chord: "C", member: 0 }).figures.standings.NeverOpened,
    ).toBe(1);
  });

  it("gives a bass on the experts' note the standing it has among the engine's", () => {
    expect(
      measured({ chord: "C", member: 0 }, bassOnE).partings[0]?.standing,
    ).toBe("RankedBehind");
  });

  it("counts no time in any standing where the engine has the same bass", () => {
    expect(
      Object.values(measured({ chord: "C", member: 1 }).figures.standings),
    ).toEqual([0, 0, 0, 0, 0]);
  });
});
