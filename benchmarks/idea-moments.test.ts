import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { ideaMomentsOf, ideaResultsOf } from "./idea-moments";
import { type MeasureSpan, placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const SPANS = new Map<number, MeasureSpan>([
  [1, { start: 0, length: 1 }],
  [2, { start: 1, length: 1 }],
]);

const expert = (name: string, text: string) => ({
  name,
  labels: placeLabels(readRomanText(text), SPANS),
});

const agreements = (...texts: readonly string[]) =>
  ideaMomentsOf(texts.map((text, index) => expert(`e${index}`, text))).map(
    (each) => [each.idea, each.agreement],
  );

describe("ideaMomentsOf", () => {
  it("counts a moment both experts label alike once", () => {
    expect(agreements("m1 C: I\nm2 V/V", "m1 C: I\nm2 V7/V")).toEqual([
      ["Applied", "Both"],
    ]);
  });

  it("says where the other expert names the same chord under another key", () => {
    expect(agreements("m1 C: I\nm2 V/V", "m1 C: I\nm2 G: V")).toEqual([
      ["Applied", "SameChordOtherKey"],
      ["KeyChange", "OneExpert"],
    ]);
  });

  it("takes a moment one expert names alone as one expert's", () => {
    expect(agreements("m1 C: I\nm2 V/V", "m1 C: I\nm2 IV")).toEqual([
      ["Applied", "OneExpert"],
    ]);
  });

  it("finds a change of key both experts make in the same measure", () => {
    expect(agreements("m1 C: I\nm2 G: I", "m1 C: I\nm2 b2 G: I")).toEqual([
      ["KeyChange", "Both"],
    ]);
  });

  it("marks the moments of a piece only one expert analysed", () => {
    expect(agreements("m1 C: I\nm2 V/V")).toEqual([["Applied", "OnlyExpert"]]);
  });
});

/** C major throughout, with a D-major triad preferred in measure 2. */
function snapshot() {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    chordForTest("c", [0, 1]),
    { ...chordForTest("d", [1, undefined]), chord: chord("D") },
  ];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map<string, number>(),
    rankings: {
      Key: { best: [{ id: "k", from: 0, to: 2 }], alternatives: [], margin: 1 },
      Chord: {
        best: [
          { id: "c", from: 0, to: 1 },
          { id: "d", from: 1, to: 2 },
        ],
        alternatives: [],
        margin: 1,
      },
    },
  };
}

const resultOf = (text: string) =>
  ideaResultsOf(
    ideaMomentsOf([expert("e", text)]),
    [snapshot(), snapshot()],
    [0, 1],
  )[0];

describe("ideaResultsOf", () => {
  it("finds the expert's chord preferred in the expert's key", () => {
    expect(resultOf("m1 C: I\nm2 V/V")?.hindsight.standing).toBe("Preferred");
  });

  it("says the engine hears an applied chord under the home key", () => {
    expect(resultOf("m1 C: I\nm2 V/V")?.hindsight.appliedKeyHeard).toBe("Home");
  });

  it("finds a chord no hypothesis holds never opened", () => {
    expect(resultOf("m1 C: I\nm2 Ger65")?.atTheTime.standing).toBe(
      "NeverOpened",
    );
  });

  it("finds a key change whose new key the engine never opens", () => {
    expect(resultOf("m1 C: I\nm2 G: I")?.hindsight.standing).toBe(
      "NeverOpened",
    );
  });

  it("finds the pattern of an applied chord never offered where no tonicization is held", () => {
    expect(resultOf("m1 C: I\nm2 V/V")?.pattern?.hindsight).toBe(
      "NeverOffered",
    );
  });

  it("gives no pattern standing for a change of key", () => {
    expect(resultOf("m1 C: I\nm2 G: I")?.pattern).toBeUndefined();
  });
});
