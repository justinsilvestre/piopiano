import { describe, expect, it } from "vitest";
import { dcmlPedalsOf, romanTextPedalsOf } from "./pedal-references";

const SPANS = new Map([
  [0, { start: 0, length: 0.25 }],
  [1, { start: 0.25, length: 1 }],
  [2, { start: 1.25, length: 1 }],
  [3, { start: 2.25, length: 1 }],
]);

const SCORE = { spans: SPANS, beatLengthAt: () => 0.25 };

describe("romanTextPedalsOf", () => {
  it("reads a pedal's note, its measure, and where it begins and ends", () => {
    expect(romanTextPedalsOf("Pedal: F m1 b2 m2 b3", SCORE)).toEqual([
      { pitchClass: 5, start: 0.5, end: 2, measure: 1 },
    ]);
  });

  it("begins a pedal without a start beat at its measure's start", () => {
    expect(romanTextPedalsOf("Pedal: F m1 m2 b3", SCORE)[0]?.start).toBe(0.25);
  });

  it("runs a pedal without an end beat through its end measure", () => {
    expect(romanTextPedalsOf("Pedal: F m1 m2", SCORE)[0]?.end).toBe(2.25);
  });

  it("ends a pedal without an end measure in the measure it begins in", () => {
    expect(romanTextPedalsOf("Pedal: F m2 b1 b2", SCORE)[0]?.end).toBe(1.75);
  });

  it("reads a beat between beats", () => {
    expect(romanTextPedalsOf("Pedal: F m1 b1.5 m2", SCORE)[0]?.start).toBe(
      0.375,
    );
  });

  it("reads a flat note", () => {
    expect(romanTextPedalsOf("Pedal: Bb m1 m2", SCORE)[0]?.pitchClass).toBe(10);
  });

  it("reads a flat written with a minus sign", () => {
    expect(romanTextPedalsOf("Pedal: B- m1 m2", SCORE)[0]?.pitchClass).toBe(10);
  });

  it("reads a sharp note", () => {
    expect(romanTextPedalsOf("Pedal: C# m1 m2", SCORE)[0]?.pitchClass).toBe(1);
  });

  it("leaves aside a comment after the pedal", () => {
    expect(
      romanTextPedalsOf("Pedal: A m1 m2 (inner voice)", SCORE)[0]?.end,
    ).toBe(2.25);
  });

  it("counts beats in the length of the measure's own beat", () => {
    expect(
      romanTextPedalsOf("Pedal: F m2 b3 m2 b3", {
        spans: SPANS,
        beatLengthAt: (measure) => (measure === 2 ? 0.125 : 0.25),
      })[0]?.end,
    ).toBe(1.625);
  });

  it("leaves out a pedal whose measures are not given", () => {
    expect(romanTextPedalsOf("Pedal: F m3 m4", SCORE)).toEqual([]);
  });

  it("leaves aside lines other than pedals", () => {
    expect(
      romanTextPedalsOf("Time Signature: 4/4\nm1 C: I\nNote: pedal", SCORE),
    ).toEqual([]);
  });
});

const table = (...rows: readonly string[]) =>
  ["mc\tmn\tmn_onset\tglobalkey\tlocalkey\tpedal\tlabel", ...rows].join("\n");

describe("dcmlPedalsOf", () => {
  it("runs a pedal from its first row to the first row after it", () => {
    expect(
      dcmlPedalsOf(
        table(
          "1\t1\t0\tC\tI\tV\tV[V",
          "2\t2\t0\tC\tI\tV\tI64",
          "2\t2\t1/2\tC\tI\tV\tV]",
          "3\t3\t0\tC\tI\t\tI",
        ),
        SPANS,
      ),
    ).toEqual([{ pitchClass: 7, start: 0.25, end: 2.25, measure: 1 }]);
  });

  it("names the pedal's note in the local key", () => {
    expect(
      dcmlPedalsOf(
        table("1\t1\t0\tC\tV\tV\tV[V]", "2\t2\t0\tC\tV\t\tI"),
        SPANS,
      )[0]?.pitchClass,
    ).toBe(2);
  });

  it("reads a lowercase local key as minor", () => {
    expect(
      dcmlPedalsOf(
        table("1\t1\t0\tC\tvi\tIII\tIII[III]", "2\t2\t0\tC\tvi\t\ti"),
        SPANS,
      )[0]?.pitchClass,
    ).toBe(0);
  });

  it("reads a lowercase global key as minor", () => {
    expect(
      dcmlPedalsOf(
        table("1\t1\t0\ta\tIII\tI\tI[I]", "2\t2\t0\ta\tIII\t\tI"),
        SPANS,
      )[0]?.pitchClass,
    ).toBe(0);
  });

  it("runs a pedal on the table's last row to the end of its measure", () => {
    expect(dcmlPedalsOf(table("3\t3\t1/2\tC\tI\tI\tI[I]"), SPANS)[0]?.end).toBe(
      3.25,
    );
  });

  it("begins a new pedal where one begins right after another closes", () => {
    expect(
      dcmlPedalsOf(
        table(
          "1\t1\t0\tC\tI\tI\tI[I]",
          "2\t2\t0\tC\tI\tV\tV[V]",
          "3\t3\t0\tC\tI\t\tI",
        ),
        SPANS,
      ),
    ).toEqual([
      { pitchClass: 0, start: 0.25, end: 1.25, measure: 1 },
      { pitchClass: 7, start: 1.25, end: 2.25, measure: 2 },
    ]);
  });

  it("reads the last of several endings of a measure", () => {
    expect(
      dcmlPedalsOf(
        table(
          "2\t2\t0\tC\tI\tI\tI[I]",
          "3\t2\t0\tC\tI\tV\tV[V]",
          "4\t3\t0\tC\tI\t\tI",
        ),
        SPANS,
      ).map((pedal) => pedal.pitchClass),
    ).toEqual([7]);
  });

  it("leaves out a pedal whose measure is not given", () => {
    expect(
      dcmlPedalsOf(
        table("5\t5\t0\tC\tI\tI\tI[I]", "6\t6\t0\tC\tI\t\tI"),
        SPANS,
      ),
    ).toEqual([]);
  });
});
