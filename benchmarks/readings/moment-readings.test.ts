import { describe, expect, it } from "vitest";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { stepsOf } from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { momentTallyOf, musicBlanksOf, summedMoments } from "./moment-readings";
import { keyLeftAt } from "./rankings-for-test";

/** Notes F#4, D4, B3 and G3 sound at event 0, with ids 0 to 3 from the highest down. */
const HEARD = heardUpTo(
  observe(
    stepsOf([
      {
        at: 0,
        notes: ["F#4", "D4", "B3", "G3"].map((name) => ({ name, length: 1 })),
      },
    ]),
  ),
  0,
);

const readingOf = (
  hypotheses: readonly Hypothesis[],
  rankings: Rankings = {},
) => ({
  heard: HEARD,
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  rankings,
});

const chordOver = (
  id: string,
  memberIds: readonly number[],
): ChordHypothesis => ({
  ...chordForTest(id, [0, 1]),
  memberIds,
});

/** G, G major seventh and a second G, which the screen gathers into one group beside the G heard, and a lone reading of F sharp. */
const GROUPED = readingOf(
  [
    chordOver("heard", [1, 2, 3]),
    {
      ...chordOver("seventh", [0, 1, 2, 3]),
      chord: chord("G", "MajorSeventh"),
    },
    { ...chordOver("again", [1, 2, 3]), chord: chord("E", "Minor") },
    { ...chordOver("high", [0]), chord: chord("F#", "Major") },
  ],
  {
    Chord: {
      best: [{ id: "heard", from: 0, to: 1 }],
      alternatives: [],
      margin: 6,
    },
  },
);

/** C major, with a C-major triad, a C dominant seventh, and an A-minor triad live over the first event, and a set-aside D-minor triad. */
const READING = readingOf([
  keyForTest("k", [0, undefined]),
  chordForTest("c", [0, 1]),
  { ...chordForTest("c7", [0, 1]), chord: chord("C", "DominantSeventh") },
  { ...chordForTest("a", [0, 1]), chord: chord("A", "Minor") },
  {
    ...chordForTest("d", [0, 1]),
    chord: chord("D", "Minor"),
    status: "Unlikely",
  },
]);

const EVENTS = [
  { event: 0, length: 1 },
  { event: 1, length: 1 },
];

describe("momentTallyOf", () => {
  it("counts the distinct live chords at each event, weighted by time", () => {
    expect(momentTallyOf(EVENTS, READING).chords).toBe(3);
  });

  it("counts chords of the same root once", () => {
    expect(momentTallyOf(EVENTS, READING).roots).toBe(2);
  });

  it("counts a group of rivals of the same notes as one reading", () => {
    expect(
      momentTallyOf([{ event: 0, length: 1 }], GROUPED).groupedChords,
    ).toBe(3);
  });

  it("still counts every rival on its own in the old count", () => {
    expect(momentTallyOf([{ event: 0, length: 1 }], GROUPED).chords).toBe(4);
  });

  it("counts a reading of other notes on its own", () => {
    expect(momentTallyOf(EVENTS, READING).groupedChords).toBe(3);
  });

  it("counts the distinct live keys", () => {
    expect(momentTallyOf(EVENTS, READING).keys).toBe(2);
  });

  it("leaves out a key where it falls beyond its margin", () => {
    const reading = readingOf(
      [keyForTest("k", [0, undefined])],
      keyLeftAt("k", 2),
    );
    expect(momentTallyOf([{ event: 3, length: 1 }], reading).keys).toBe(0);
  });

  it("counts the time with no live chord as blank", () => {
    expect(momentTallyOf(EVENTS, READING).blank).toBe(1);
  });

  it("counts the time", () => {
    expect(momentTallyOf(EVENTS, READING).time).toBe(2);
  });
});

describe("summedMoments", () => {
  it("adds each figure", () => {
    const one = momentTallyOf(EVENTS, READING);
    expect(summedMoments([one, one]).roots).toBe(4);
  });
});

describe("musicBlanksOf", () => {
  const empty = readingOf([]);
  const snapshots = [empty, READING];

  it("counts the time with no chord in the snapshot after each event itself", () => {
    expect(musicBlanksOf(snapshots, [0, 0.5], 1).atTheTime).toBe(1);
  });

  it("counts the time with no chord in the last snapshot", () => {
    expect(musicBlanksOf(snapshots, [0, 0.5], 1).hindsight).toBe(0.5);
  });

  it("counts the music's time from its first event to its end", () => {
    expect(musicBlanksOf(snapshots, [0, 0.5], 1).time).toBe(1);
  });
});
