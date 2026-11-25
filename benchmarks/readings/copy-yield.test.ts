import { describe, expect, it } from "vitest";
import {
  behindForTest,
  chordForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  chord,
  key,
  spelled,
} from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { ALL_COPIES } from "./copy-relations";
import { copyYieldOf, summedCopyYields, type YieldPlace } from "./copy-yield";

const copyOf = (
  id: string,
  rule: string,
  root: string,
  quality: "Major" | "Minor" = "Major",
): ChordHypothesis => ({
  ...chordForTest(id, [0, 2]),
  chord: chord(root, quality),
  behind: behindForTest("c", rule),
});

const readingOf = (hypotheses: readonly Hypothesis[]) => ({
  hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
  rankings: {},
});

/** C preferred over two events, with A minor offered behind it by two rules of one relation, G behind it by one, and C itself again behind it. */
const READING = readingOf([
  chordForTest("c", [0, 2]),
  copyOf("a1", "oneFunction", "A", "Minor"),
  copyOf("a2", "dominantSeventh", "A", "Minor"),
  copyOf("g", "earlierBeat", "G"),
  copyOf("c2", "setAside", "C"),
]);

const A_MINOR = {
  key: key("C"),
  chord: {
    root: spelled("A"),
    quality: "Minor",
    hasSeventh: false,
    inversion: 0,
  },
} as const;

const placeOf = (agreement: YieldPlace["agreement"]): YieldPlace => ({
  onset: 0,
  end: 2,
  agreement,
  labels: [A_MINOR],
});

const agreed = () => copyYieldOf([placeOf("Agree")], READING, [0, 1]).agree;

describe("copyYieldOf", () => {
  it("counts the distinct chords shown only as copies, weighted by time", () => {
    expect(agreed().chords[ALL_COPIES]).toBe(4);
  });

  it("counts the time a copy is the expert's chord", () => {
    expect(agreed().experts[ALL_COPIES]).toBe(2);
  });

  it("counts a chord under each rule that offers it", () => {
    expect(agreed().chords.dominantSeventh).toBe(2);
  });

  it("counts a chord once under a relation that two of its rules share", () => {
    expect(agreed().chords["The same notes, another chord"]).toBe(2);
  });

  it("leaves out a chord the preferred reading also shows", () => {
    expect(agreed().chords.setAside).toBeUndefined();
  });

  it("counts the time where the experts differ apart", () => {
    expect(copyYieldOf([placeOf("Differ")], READING, [0, 1]).differ.time).toBe(
      2,
    );
  });
});

describe("summedCopyYields", () => {
  it("adds each group's chords", () => {
    const one = copyYieldOf([placeOf("Agree")], READING, [0, 1]);
    expect(summedCopyYields([one, one]).agree.chords.earlierBeat).toBe(4);
  });
});
