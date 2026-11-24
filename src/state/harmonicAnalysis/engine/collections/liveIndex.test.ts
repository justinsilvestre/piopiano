import { describe, expect, it } from "vitest";
import {
  liveChordsStartingAt,
  liveNumeralsOfChord,
} from "#state/harmonicAnalysis/engine/collections/liveIndex.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { Revision } from "#state/harmonicAnalysis/engine/revision.ts";

function numeralForTest(id: string, chordId: string): NumeralHypothesis {
  const { key } = keyForTest("key", [0, undefined]);
  return {
    ...chordForTest(id, [0, 2]),
    kind: "Numeral",
    layer: "Function",
    numeral: { kind: "Diatonic", text: "I" } as NumeralHypothesis["numeral"],
    key,
    chordId,
    harmonicFunction: "Tonic",
  } as unknown as NumeralHypothesis;
}

function revisionOf(hypotheses: readonly Hypothesis[]): Revision {
  return new Revision(new Map(hypotheses.map((each) => [each.id, each])));
}

const idsOf = (hypotheses: readonly Hypothesis[]) =>
  hypotheses.map((each) => each.id);

describe("liveChordsStartingAt", () => {
  it("gives the live chords that begin at the event, in the order they were set", () => {
    const hypotheses = revisionOf([
      chordForTest("b", [2, 4]),
      chordForTest("a", [0, 2]),
      chordForTest("c", [2, undefined]),
    ]);
    expect(idsOf(liveChordsStartingAt(hypotheses, 2))).toEqual(["b", "c"]);
  });

  it("leaves out a chord that is no longer live", () => {
    const hypotheses = revisionOf([
      { ...chordForTest("b", [2, 4]), status: "Closed" },
      chordForTest("c", [2, undefined]),
    ]);
    expect(idsOf(liveChordsStartingAt(hypotheses, 2))).toEqual(["c"]);
  });

  it("follows a chord set after an earlier lookup", () => {
    const hypotheses = revisionOf([chordForTest("a", [2, 4])]);
    liveChordsStartingAt(hypotheses, 2);
    hypotheses.set("b", chordForTest("b", [2, 3]));
    expect(idsOf(liveChordsStartingAt(hypotheses, 2))).toEqual(["a", "b"]);
  });

  it("gives nothing where no chord begins", () => {
    expect(liveChordsStartingAt(revisionOf([]), 5)).toEqual([]);
  });
});

describe("liveNumeralsOfChord", () => {
  it("gives the live numerals that read the chord, in the order they were set", () => {
    const hypotheses = revisionOf([
      numeralForTest("n1", "a"),
      numeralForTest("n2", "b"),
      numeralForTest("n3", "a"),
    ]);
    expect(idsOf(liveNumeralsOfChord(hypotheses, "a"))).toEqual(["n1", "n3"]);
  });

  it("gives the same numerals for a plain map of hypotheses", () => {
    const hypotheses = new Map<string, Hypothesis>([
      ["n1", numeralForTest("n1", "a")],
    ]);
    expect(idsOf(liveNumeralsOfChord(hypotheses, "a"))).toEqual(["n1"]);
  });
});
