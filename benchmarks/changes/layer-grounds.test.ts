import { describe, expect, it } from "vitest";
import { kindLoopsOf, layerGroundsOf, mergedRestsOn } from "./layer-grounds";

const table = {
  Cadence: ["Numeral"],
  Chord: ["Chord"],
  Key: [],
  Numeral: ["Chord", "Key"],
  Phrase: ["Cadence", "Phrase"],
  Progression: ["Numeral"],
  Tonicization: ["EmbellishingChord", "Numeral"],
  EmbellishingChord: ["Key", "Tonicization"],
};

describe("mergedRestsOn", () => {
  it("gives each kind every kind it rests on in any table", () => {
    expect(
      mergedRestsOn([{ Numeral: ["Chord"] }, { Numeral: ["Key"] }]).Numeral,
    ).toEqual(["Chord", "Key"]);
  });
});

describe("layerGroundsOf", () => {
  it("gives the cadence layer the layer of the numerals it rests on", () => {
    expect(layerGroundsOf(table).Cadence).toEqual(["Chord"]);
  });

  it("gives the chord layer the key, through numerals", () => {
    expect(layerGroundsOf(table).Chord).toEqual(["Key"]);
  });

  it("gives the key layer nothing", () => {
    expect(layerGroundsOf(table).Key).toEqual([]);
  });

  it("follows the table through kinds it does not measure", () => {
    expect(
      layerGroundsOf({ Cadence: ["Phrase"], Phrase: ["Key"] }).Cadence,
    ).toEqual(["Key"]);
  });
});

describe("kindLoopsOf", () => {
  it("finds kinds that rest on each other and kinds that rest on their own kind", () => {
    expect(kindLoopsOf(table)).toEqual([
      ["Chord"],
      ["EmbellishingChord", "Tonicization"],
      ["Phrase"],
    ]);
  });
});
