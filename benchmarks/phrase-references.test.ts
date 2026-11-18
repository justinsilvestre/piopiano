import { describe, expect, it } from "vitest";
import { dcmlPhrasesOf, markedPhrasesOf } from "./phrase-references";
import { placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const table = (...rows: readonly string[]) =>
  ["mc\tmn\tmn_onset\tphraseend", ...rows].join("\n");

const SPANS = new Map([
  [0, { start: 0, length: 0.25 }],
  [1, { start: 0.25, length: 1 }],
  [2, { start: 1.25, length: 1 }],
  [3, { start: 2.25, length: 1 }],
]);

describe("dcmlPhrasesOf", () => {
  it("pairs a phrase's beginning with its end", () => {
    expect(dcmlPhrasesOf(table("1\t0\t0\t{", "3\t2\t0\t}"), SPANS)).toEqual([
      { start: 0, end: 1.25 },
    ]);
  });

  it("reads a mark that ends one phrase and begins the next as both", () => {
    expect(
      dcmlPhrasesOf(table("1\t0\t0\t{", "3\t2\t0\t}{", "4\t3\t1/2\t}"), SPANS),
    ).toEqual([
      { start: 0, end: 1.25 },
      { start: 1.25, end: 2.75 },
    ]);
  });

  it("gives an end without a beginning no start", () => {
    expect(dcmlPhrasesOf(table("3\t2\t0\t}"), SPANS)).toEqual([
      { start: undefined, end: 1.25 },
    ]);
  });

  it("reads the last of several endings of a measure", () => {
    expect(
      dcmlPhrasesOf(table("1\t0\t0\t{", "3\t2\t0\t}", "4\t2\t1/4\t}"), SPANS),
    ).toEqual([{ start: 0, end: 1.5 }]);
  });
});

describe("markedPhrasesOf", () => {
  const text = "Time Signature: 4/4\nm1 C: I b3 V ||\nm2 I b3 V\nm3 I ||";
  const labels = placeLabels(
    readRomanText(text),
    new Map([
      [1, { start: 0, length: 1 }],
      [2, { start: 1, length: 1 }],
      [3, { start: 2, length: 1 }],
    ]),
  );

  it("runs each phrase from the label after the mark before it to its own mark", () => {
    expect(markedPhrasesOf(text, labels)).toEqual([
      { start: 0, end: 0.5 },
      { start: 1, end: 2 },
    ]);
  });
});
