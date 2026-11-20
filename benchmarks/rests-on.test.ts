import { describe, expect, it } from "vitest";
import { restsOnTableOf } from "./rests-on";

const hypotheses = new Map([
  ["key", { kind: "Key", restsOn: [] }],
  ["chord", { kind: "Chord", restsOn: [] }],
  ["numeral", { kind: "Numeral", restsOn: ["key", "chord"] }],
  ["cadence", { kind: "Cadence", restsOn: ["numeral", "gone"] }],
] as const);

describe("restsOnTableOf", () => {
  it("gives the kinds each kind rests on, in alphabetical order", () => {
    expect(restsOnTableOf(hypotheses).Numeral).toEqual(["Chord", "Key"]);
  });

  it("gives a kind that rests on nothing an empty list", () => {
    expect(restsOnTableOf(hypotheses).Key).toEqual([]);
  });

  it("passes over grounds the hypotheses do not hold", () => {
    expect(restsOnTableOf(hypotheses).Cadence).toEqual(["Numeral"]);
  });

  it("lists the kinds in alphabetical order", () => {
    expect(Object.keys(restsOnTableOf(hypotheses))).toEqual([
      "Cadence",
      "Chord",
      "Key",
      "Numeral",
    ]);
  });
});
