import { describe, expect, it } from "vitest";
import {
  isTransposed,
  melodyFrom,
  similarityOf,
} from "#state/harmonicAnalysis/engine/layers/phrases/melodicMatch.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  melody as quarterNotes,
  stepsOf,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";

const melody = (...notes: readonly (readonly [number, number])[]) =>
  notes.map(([midi, at]) => ({ midi, at }));

const opening = melody([60, 0], [64, 0.25], [67, 0.5], [72, 0.75]);

describe("similarityOf", () => {
  it("finds a melody the same as itself", () => {
    expect(similarityOf(opening, opening)).toBe(1);
  });

  it("finds a melody the same as its transposition", () => {
    expect(
      similarityOf(opening, melody([62, 0], [66, 0.25], [69, 0.5], [74, 0.75])),
    ).toBe(1);
  });

  it("finds half the comparisons agreeing where only the rhythm is kept", () => {
    expect(
      similarityOf(opening, melody([72, 0], [71, 0.25], [69, 0.5], [67, 0.75])),
    ).toBe(1 / 2);
  });

  it("matches less where one melody has more notes", () => {
    expect(
      similarityOf(opening, [...opening, { midi: 76, at: 0.875 }]),
    ).toBeLessThan(1);
  });

  it("cannot compare a single note", () => {
    expect(similarityOf(opening, melody([60, 0]))).toBe(0);
  });
});

describe("isTransposed", () => {
  it("finds a melody beginning on another pitch transposed", () => {
    expect(isTransposed(opening, melody([62, 0], [66, 0.25]))).toBe(true);
  });
});

describe("melodyFrom", () => {
  const passage = observe(stepsOf(quarterNotes("C5", "D5", "E5", "F5", "G5")));

  it("gives the top notes struck in the stretch, timed from its start", () => {
    expect(melodyFrom(heardUpTo(passage, 4), 0.25, 0.5)).toEqual([
      { midi: 74, at: 0 },
      { midi: 76, at: 0.25 },
    ]);
  });

  it("gives only what has been heard of a stretch not yet heard to its end", () => {
    expect(melodyFrom(heardUpTo(passage, 1), 0, 1)).toHaveLength(2);
  });

  it("gives the whole stretch once it is heard, after it was asked for in part", () => {
    melodyFrom(heardUpTo(passage, 2), 0, 1);
    expect(melodyFrom(heardUpTo(passage, 4), 0, 1)).toHaveLength(4);
  });
});
