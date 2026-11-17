import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { momentTallyOf, musicBlanksOf, summedMoments } from "./moment-readings";
import { keyLeftAt } from "./rankings-for-test";

const readingOf = (hypotheses: readonly Hypothesis[]) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  rankings: {},
});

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

  it("counts the distinct live keys", () => {
    expect(momentTallyOf(EVENTS, READING).keys).toBe(2);
  });

  it("leaves out a key where it falls beyond its margin", () => {
    const reading = {
      hypotheses: new Map([["k", keyForTest("k", [0, undefined])]]),
      rankings: keyLeftAt("k", 2),
    };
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
