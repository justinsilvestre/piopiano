import { describe, expect, it } from "vitest";
import {
  derivedCadencesOf,
  familiesOf,
  markedCadencesOf,
} from "./cadence-of-numerals";
import { phraseMarksOf } from "./phrase-marks";
import { type MeasureSpan, placeLabels } from "./place-labels";
import { readRomanText } from "./read-roman-text";

const pair = (text: string) => {
  const [approach, goal] = readRomanText(text).labels;
  return familiesOf(approach, goal);
};

describe("familiesOf", () => {
  it("hears V to I as authentic", () => {
    expect(pair("m1 C: V b3 I")).toEqual(["Authentic"]);
  });

  it("hears V7 to i in minor as authentic", () => {
    expect(pair("m1 c: V7 b3 i")).toEqual(["Authentic"]);
  });

  it("hears a cadential six-four to I as authentic", () => {
    expect(pair("m1 C: Cad64 b3 I")).toEqual(["Authentic"]);
  });

  it("hears vii°6 to I as authentic", () => {
    expect(pair("m1 C: viio6 b3 I")).toEqual(["Authentic"]);
  });

  it("hears V to I6 as authentic or evaded", () => {
    expect(pair("m1 C: V b3 I6")).toEqual(["Authentic", "Evaded"]);
  });

  it("hears ii6 to V as half", () => {
    expect(pair("m1 C: ii6 b3 V")).toEqual(["Half"]);
  });

  it("does not hear V to V7 as half", () => {
    expect(pair("m1 C: V b3 V7")).toEqual([]);
  });

  it("hears V to vi as deceptive", () => {
    expect(pair("m1 C: V b3 vi")).toEqual(["Deceptive"]);
  });

  it("hears IV to I as plagal", () => {
    expect(pair("m1 C: IV b3 I")).toEqual(["Plagal"]);
  });

  it("does not hear an applied dominant to I as authentic", () => {
    expect(pair("m1 C: V/V b3 I")).toEqual([]);
  });

  it("does not hear V to a tonic six-four as authentic", () => {
    expect(pair("m1 C: V b3 I64")).toEqual([]);
  });

  it("hears nothing across a change of key", () => {
    expect(pair("m1 C: V b3 G: I")).toEqual([]);
  });
});

const SPANS = new Map<number, MeasureSpan>(
  Array.from({ length: 8 }, (_, index) => [
    index + 1,
    { start: index, length: 1 },
  ]),
);

const derived = (text: string, topIsTonic = true) => {
  const romanText = readRomanText(text);
  return derivedCadencesOf(placeLabels(romanText, SPANS), {
    beatLengthAt: () => 0.25,
    spans: SPANS,
    isTonicOnTop: () => topIsTonic,
  }).map((each) => `m${each.measure} b${each.beat} ${each.kind}`);
};

describe("derivedCadencesOf", () => {
  it("finds a perfect authentic cadence with the tonic on top", () => {
    expect(derived("m1 C: I\nm2 IV\nm3 V\nm4 I")).toEqual(["m4 b1 PAC"]);
  });

  it("finds an imperfect authentic cadence without the tonic on top", () => {
    expect(derived("m1 C: I\nm2 IV\nm3 V\nm4 I", false)).toEqual(["m4 b1 IAC"]);
  });

  it("finds a half cadence", () => {
    expect(derived("m1 C: I\nm2 I\nm3 ii6\nm4 V")).toEqual(["m4 b1 HC"]);
  });

  it("leaves out a goal on a weaker beat than the chord before it", () => {
    expect(derived("m1 C: I\nm2 I\nm3 I\nm4 IV b2 I b3 ii")).toEqual([]);
  });

  it("keeps a goal on the downbeat after a downbeat", () => {
    expect(derived("m1 C: I\nm2 I\nm3 V\nm4 I")).toEqual(["m4 b1 PAC"]);
  });

  it("leaves out an inverted dominant", () => {
    expect(derived("m1 C: I\nm2 I\nm3 V65\nm4 I")).toEqual([]);
  });

  it("leaves out a goal less than two measures after the last", () => {
    expect(derived("m1 C: I\nm2 I\nm3 V\nm4 I b3 V\nm5 I")).toEqual([
      "m4 b1 PAC",
    ]);
  });

  it("leaves out a goal in the first two measures", () => {
    expect(derived("m1 C: V\nm2 I\nm3 IV\nm4 I")).toEqual(["m4 b1 PC"]);
  });

  it("finds a deceptive cadence", () => {
    expect(derived("m1 C: I\nm2 I\nm3 V\nm4 vi")).toEqual(["m4 b1 DC"]);
  });

  it("keeps a goal on a weak beat that begins the last chord", () => {
    expect(derived("m1 C: I\nm2 I\nm3 ii b3 V b4 I\nm4 I")).toEqual([
      "m3 b4 PAC",
    ]);
  });
});

describe("markedCadencesOf", () => {
  const marked = (text: string) =>
    markedCadencesOf(
      placeLabels(readRomanText(text), SPANS),
      phraseMarksOf(text),
      { beatLengthAt: () => 0.25, spans: SPANS, isTonicOnTop: () => true },
    ).map((each) => `m${each.measure} b${each.beat} ${each.kind}`);

  it("finds a half cadence where the expert marks a phrase's end", () => {
    expect(marked("m1 C: I b2 V6 b3 I b4 vi\nm2 V ||")).toEqual(["m2 b1 HC"]);
  });

  it("finds a half cadence on a marked V7", () => {
    expect(marked("m1 C: I\nm2 IV b3 V7 ||")).toEqual(["m2 b3 HC"]);
  });

  it("finds a half cadence on a marked applied V", () => {
    expect(marked("m1 C: I\nm2 ii b3 V/V ||")).toEqual(["m2 b3 HC"]);
  });

  it("finds no cadence at a mark the chords make none at", () => {
    expect(marked("m1 C: I\nm2 vi b3 ii ||")).toEqual([]);
  });
});
