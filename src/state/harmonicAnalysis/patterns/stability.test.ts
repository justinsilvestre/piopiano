import { describe, expect, it } from "vitest";
import type { Quality } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord, key } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import {
  type ChordInKey,
  chordDistance,
  levelsOf,
  stabilityOf,
  tonicTriadOf,
} from "#state/harmonicAnalysis/patterns/stability.ts";

const inC = (root: string, quality: Quality = "Major"): ChordInKey => ({
  chord: chord(root, quality),
  key: key("C"),
});

const tonicOfC = tonicTriadOf(key("C"));

const byNumber = (first: number, second: number) => first - second;

describe("levelsOf", () => {
  it("gives the triad level of a seventh chord its triad alone", () => {
    expect(
      [...(levelsOf(inC("G", "DominantSeventh"))[2] ?? [])].sort(byNumber),
    ).toEqual([2, 7, 11]);
  });

  it("gives a minor key's scale level the notes of its signature", () => {
    expect(
      [...(levelsOf(tonicTriadOf(key("A", "Minor")))[3] ?? [])].sort(byNumber),
    ).toEqual([0, 2, 4, 5, 7, 9, 11]);
  });

  it("adds a chord tone outside the scale to the scale level of the chord's space", () => {
    const dominant = { chord: chord("E"), key: key("A", "Minor") };
    expect(levelsOf(dominant)[3]?.has(8)).toBe(true);
  });
});

describe("stabilityOf", () => {
  describe("under the tonic triad of C major", () => {
    it("gives the root 5", () => {
      expect(stabilityOf(tonicOfC, 0)).toBe(5);
    });

    it("gives the fifth 4", () => {
      expect(stabilityOf(tonicOfC, 7)).toBe(4);
    });

    it("gives the third 3", () => {
      expect(stabilityOf(tonicOfC, 4)).toBe(3);
    });

    it("gives a note of the scale outside the triad 2", () => {
      expect(stabilityOf(tonicOfC, 2)).toBe(2);
    });

    it("gives a note outside the scale 1", () => {
      expect(stabilityOf(tonicOfC, 1)).toBe(1);
    });
  });

  it("gives the seventh of V⁷ in C major the stability of a scale note", () => {
    expect(stabilityOf(inC("G", "DominantSeventh"), 5)).toBe(2);
  });

  it("gives the raised seventh of A minor under its tonic the stability of a note outside the scale", () => {
    expect(stabilityOf(tonicTriadOf(key("A", "Minor")), 8)).toBe(1);
  });
});

describe("chordDistance", () => {
  describe("gives the values Lerdahl and Krumhansl publish", () => {
    it.each([
      ["I to V", inC("G"), 5],
      ["I to IV", inC("F"), 5],
      ["I to vi", inC("A", "Minor"), 7],
      ["I to iii", inC("E", "Minor"), 7],
      ["I to ii", inC("D", "Minor"), 8],
      ["I to vii°", inC("B", "Diminished"), 8],
      ["I in C major to I in G major", tonicTriadOf(key("G")), 7],
      ["I in C major to i in A minor", tonicTriadOf(key("A", "Minor")), 7],
      ["I in C major to i in C minor", tonicTriadOf(key("C", "Minor")), 7],
    ] as const)("from %s", (_, to, distance) => {
      expect(chordDistance(tonicOfC, to)).toBe(distance);
    });
  });

  it("gives 0 from a chord to itself", () => {
    expect(chordDistance(tonicOfC, tonicOfC)).toBe(0);
  });

  it("counts the root's steps around all twelve fifths where the first root is outside the second chord's scale", () => {
    expect(chordDistance(inC("F#", "Diminished"), inC("C"))).toBe(10);
  });

  describe("on the published values that depend on details the rule as stated leaves open", () => {
    it("gives ii⁶₅ to V 5, where the published value is 7", () => {
      expect(chordDistance(inC("D", "MinorSeventh"), inC("G"))).toBe(5);
    });

    it("gives ii⁶₅ to I⁶ 8, where the published value is 9", () => {
      expect(chordDistance(inC("D", "MinorSeventh"), tonicOfC)).toBe(8);
    });

    it("gives I to vii°⁶ 8, where the published value is 5", () => {
      expect(chordDistance(tonicOfC, inC("B", "Diminished"))).toBe(8);
    });
  });
});
