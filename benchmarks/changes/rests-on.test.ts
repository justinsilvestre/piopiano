import { describe, expect, it } from "vitest";
import { restsOnTableOf } from "./rests-on";

const metThrough = (via: string) => ({
  condition: "It is the harmonic goal of a likely phrase.",
  isMet: true,
  noteIds: [],
  via,
});

const hypotheses = new Map([
  ["key", { kind: "Key", restsOn: [], reasons: [] }],
  ["chord", { kind: "Chord", restsOn: [], reasons: [] }],
  ["numeral", { kind: "Numeral", restsOn: ["key", "chord"], reasons: [] }],
  [
    "cadence",
    {
      kind: "Cadence",
      restsOn: ["numeral"],
      reasons: [metThrough("phrase")],
    },
  ],
  ["phrase", { kind: "Phrase", restsOn: ["cadence", "gone"], reasons: [] }],
  [
    "progression",
    {
      kind: "Progression",
      restsOn: [],
      reasons: [{ ...metThrough("key"), isMet: false }],
    },
  ],
  [
    "tonicization",
    {
      kind: "Tonicization",
      restsOn: [],
      reasons: [{ ...metThrough("chord"), isFinding: true }],
    },
  ],
] as const);

describe("restsOnTableOf", () => {
  it("gives the kinds each kind rests on, in alphabetical order", () => {
    expect(restsOnTableOf(hypotheses).Numeral).toEqual(["Chord", "Key"]);
  });

  it("gives a kind that rests on nothing an empty list", () => {
    expect(restsOnTableOf(hypotheses).Key).toEqual([]);
  });

  it("counts the hypothesis a met condition is met through as a ground", () => {
    expect(restsOnTableOf(hypotheses).Cadence).toEqual(["Numeral", "Phrase"]);
  });

  it("passes over the hypothesis named by a condition not met", () => {
    expect(restsOnTableOf(hypotheses).Progression).toEqual([]);
  });

  it("passes over the hypothesis named by a finding", () => {
    expect(restsOnTableOf(hypotheses).Tonicization).toEqual([]);
  });

  it("passes over grounds the hypotheses do not hold", () => {
    expect(restsOnTableOf(hypotheses).Phrase).toEqual(["Cadence"]);
  });

  it("lists the kinds in alphabetical order", () => {
    expect(Object.keys(restsOnTableOf(hypotheses))).toEqual([
      "Cadence",
      "Chord",
      "Key",
      "Numeral",
      "Phrase",
      "Progression",
      "Tonicization",
    ]);
  });
});
