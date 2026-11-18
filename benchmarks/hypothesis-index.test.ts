import { describe, expect, it } from "vitest";
import {
  chordForTest,
  keyForTest,
  numeralForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { numeralsOf, ofKind, ofKindAt } from "./hypothesis-index";

/** Chords "a" over events 0 to 2, "b" from event 1 on, "c" over event 3, a key from event 0 on, and numerals of "a" and "b". */
function hypotheses() {
  const all: Hypothesis[] = [
    chordForTest("a", [0, 3]),
    chordForTest("b", [1, undefined]),
    keyForTest("k", [0, undefined]),
    { ...numeralForTest("n1", [0, 3]), chordId: "a" },
    chordForTest("c", [3, 4]),
    { ...numeralForTest("n2", [1, undefined]), chordId: "b" },
    { ...numeralForTest("n3", [0, 3]), chordId: "a" },
  ];
  return new Map(all.map((each) => [each.id, each]));
}

const idsAt = (event: number) =>
  ofKindAt(hypotheses(), "Chord", event).map((each) => each.id);

describe("ofKindAt", () => {
  it("finds a held chord among the chord readings", () => {
    const map = hypotheses();
    const held = {
      ...chordForTest("h", [0, 4]),
      kind: "HeldChord",
    } as unknown as Hypothesis;
    map.set("h", held);
    expect(ofKindAt(map, "ChordReading", 1).map((each) => each.id)).toEqual([
      "a",
      "b",
      "h",
    ]);
  });

  it("finds the hypotheses of the kind whose spans include the event, in the map's order", () => {
    expect(idsAt(1)).toEqual(["a", "b"]);
  });

  it("leaves out a hypothesis whose span ends at the event", () => {
    expect(idsAt(3)).toEqual(["b", "c"]);
  });

  it("finds an open hypothesis after every span heard has ended", () => {
    expect(idsAt(10)).toEqual(["b"]);
  });

  it("finds nothing before the first span", () => {
    expect(idsAt(-1)).toEqual([]);
  });

  it("finds hypotheses of another kind apart", () => {
    expect(ofKindAt(hypotheses(), "Key", 2).map((each) => each.id)).toEqual([
      "k",
    ]);
  });

  it("reuses the index for the same map", () => {
    const map = hypotheses();
    expect(ofKindAt(map, "Chord", 1)).toBe(ofKindAt(map, "Chord", 1));
  });
});

describe("ofKind", () => {
  it("finds every hypothesis of the kind, in the map's order", () => {
    expect(ofKind(hypotheses(), "Chord").map((each) => each.id)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});

describe("numeralsOf", () => {
  it("finds the chord's numerals, in the map's order", () => {
    expect(numeralsOf(hypotheses(), "a").map((each) => each.id)).toEqual([
      "n1",
      "n3",
    ]);
  });

  it("finds nothing for a chord without numerals", () => {
    expect(numeralsOf(hypotheses(), "c")).toEqual([]);
  });
});
