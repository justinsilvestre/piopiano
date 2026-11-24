import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { readRomanText } from "./read-roman-text";

const chopin = path.join(
  import.meta.dirname,
  "reference-scores",
  "chopin-op28-20",
  "analysis.txt",
);

const placesOf = (text: string) =>
  readRomanText(text).labels.map((label) => [label.measure, label.beat]);

const keysOf = (text: string) =>
  readRomanText(text).labels.map(
    (label) =>
      `${label.key.tonic.letter}${label.key.tonic.alter} ${label.key.mode}`,
  );

describe("readRomanText", () => {
  it("reads each numeral of a measure line at its beat", () => {
    expect(placesOf("m1 b1 c: i b2 iv7 b3.5 V7")).toEqual([
      [1, 1],
      [1, 2],
      [1, 3.5],
    ]);
  });

  it("puts a numeral with no beat before it on the first beat", () => {
    expect(placesOf("m2 ii2")).toEqual([[2, 1]]);
  });

  it("reads a beat written in hundredths as thirds of a beat", () => {
    expect(readRomanText("m1 i b2.67 iv64").labels[1]?.beat).toBe(8 / 3);
  });

  it("reads a lowercase key as minor and a flat after the letter", () => {
    expect(keysOf("m1 bb: i b3 Ab: I")).toEqual(["B-1 Minor", "A-1 Major"]);
  });

  it("carries the key over to the lines that follow", () => {
    expect(keysOf("m1 f#: i\nm2 V")).toEqual(["F1 Minor", "F1 Minor"]);
  });

  it("carries over a key change written after the last numeral of a line", () => {
    expect(keysOf("m1 C: I b3 G:\nm2 V")).toEqual(["C0 Major", "G0 Major"]);
  });

  it("copies a range of measures to the measures named", () => {
    expect(placesOf("m5 i\nm6 V b3 i\nm9-10 = m5-6").slice(3)).toEqual([
      [9, 1],
      [10, 1],
      [10, 3],
    ]);
  });

  it("copies a single measure", () => {
    expect(placesOf("m5 i\nm24 = m5")).toEqual([
      [5, 1],
      [24, 1],
    ]);
  });

  it("reads copied numerals in the key in effect where they are copied", () => {
    expect(keysOf("m1 C: I\nm2 V\nm3 G: I\nm4 = m2").at(-1)).toBe("G0 Major");
  });

  it("keeps the key written before a copied numeral", () => {
    expect(keysOf("m1 C: I\nm2 G: I\nm3 = m2\nm4 C: I\nm5 = m2").at(-1)).toBe(
      "G0 Major",
    );
  });

  it("copies from a source written without the letter m", () => {
    expect(placesOf("m1 I\nm2 = 1")).toEqual([
      [1, 1],
      [2, 1],
    ]);
  });

  it("leaves second endings aside", () => {
    expect(placesOf("m5a I\nm5b V")).toEqual([[5, 1]]);
  });

  describe("when the last ending is asked for", () => {
    const text = "m1 I\nm2a V b3 I\nm2b IV\nm3 I";
    const lastEnding = (written: string) =>
      readRomanText(written, "Last").labels.map((label) => label.numeral);

    it("reads a second ending in place of the first", () => {
      expect(lastEnding(text)).toEqual(["I", "IV", "I"]);
    });

    it("reads a second ending in the key in effect before the first", () => {
      expect(
        readRomanText("m1 G: I\nm2a I b3 C: V\nm2b I", "Last").labels.map(
          (label) => label.key.tonic.letter,
        ),
      ).toEqual(["G", "G"]);
    });

    it("reads a measure written once for both endings", () => {
      expect(lastEnding("m1 I\nm2 V\nm3 I")).toEqual(["I", "V", "I"]);
    });
  });

  it("reads a beat written with a further fraction from its first two parts", () => {
    expect(readRomanText("m1 I b1.66.5 V").labels[1]?.beat).toBeCloseTo(5 / 3);
  });

  it("reads the time signatures with the measure each begins at", () => {
    expect(
      readRomanText("Time Signature: 2/4\nm1 I\nTime Signature: 6/8\nm2 V")
        .meters,
    ).toEqual([
      { fromMeasure: 0, measureLength: 0.5, beatLength: 0.25 },
      { fromMeasure: 2, measureLength: 0.75, beatLength: 0.375 },
    ]);
  });

  it("leaves variant readings aside", () => {
    expect(placesOf("m5 i\nm5var1 VI")).toEqual([[5, 1]]);
  });

  it("leaves repeat signs aside", () => {
    expect(
      readRomanText("m1 ||: b: i b3 v :||").labels.map((each) => each.numeral),
    ).toEqual(["i", "v"]);
  });

  it("leaves metadata, notes, and pedal points aside", () => {
    expect(
      readRomanText("Composer: X\nNote: m1 is i\nPedal: G m24 m32 b1\nm1 I")
        .labels.length,
    ).toBe(1);
  });

  describe("for the beat's length", () => {
    it("takes the lower number of a simple meter", () => {
      expect(readRomanText("Time signature: 3/2").beatLength).toBe(0.5);
    });

    it("takes a dotted note in a compound meter", () => {
      expect(readRomanText("Time signature: 12/16").beatLength).toBe(3 / 16);
    });

    it("takes the whole measure in a fast 3/8", () => {
      expect(readRomanText("Time Signature: fast 3/8").beatLength).toBe(3 / 8);
    });
  });

  describe.skipIf(!existsSync(chopin))(
    "on Chopin's Prelude Op. 28 No. 20",
    () => {
      it("names the roots of the first measure", () => {
        const firstMeasure = readRomanText(readFileSync(chopin, "utf8"))
          .labels.filter((label) => label.measure === 1)
          .map((label) => label.chord && pitchClassOf(label.chord.root));
        expect(firstMeasure).toEqual([0, 5, 7, 0]);
      });
    },
  );
});
