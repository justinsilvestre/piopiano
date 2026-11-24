import { describe, expect, it } from "vitest";
import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  chordForTest,
  keyForTest,
} from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";
import { comparedSpansOf } from "../analysts/analyst-comparison";
import { expertTimelineOf } from "../references/expert-timeline";
import { type MeasureSpan, placeLabels } from "../references/place-labels";
import { readRomanText } from "../references/read-roman-text";
import { differencesOf, summedDifferences } from "./expert-differences";
import { keyLeftAt } from "./rankings-for-test";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];
const SPANS = new Map<number, MeasureSpan>([[1, { start: 0, length: 1 }]]);

/** C major throughout, with a G-major and an E-minor triad as live rivals over the whole measure. */
function reading(rankings: Rankings = {}) {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    { ...chordForTest("g", [0, undefined]), chord: chord("G") },
    { ...chordForTest("e", [0, undefined]), chord: chord("E", "Minor") },
  ];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map<string, number>(),
    rankings,
  };
}

const timelineOf = (text: string) =>
  expertTimelineOf(placeLabels(readRomanText(text), SPANS), SPANS);

const differences = (one: string, other: string) =>
  differencesOf(
    comparedSpansOf(timelineOf(one), timelineOf(other)),
    [reading(), reading(), reading(), reading()],
    EVENT_ONSETS,
  ).hindsight;

describe("differencesOf", () => {
  describe("where the experts name different chords", () => {
    it("counts the time where the analysis keeps both readings", () => {
      expect(differences("m1 C: V", "m1 C: iii").chord.both).toBe(1);
    });

    it("counts the time where it keeps one of them", () => {
      expect(differences("m1 C: V", "m1 C: IV").chord.one).toBe(1);
    });

    it("counts the time where it keeps neither", () => {
      expect(differences("m1 C: ii", "m1 C: IV").chord.neither).toBe(1);
    });
  });

  it("counts the time where the experts name different keys", () => {
    expect(differences("m1 C: V", "m1 G: I").key.one).toBe(1);
  });

  it("leaves out time where the experts name the same chord", () => {
    expect(differences("m1 C: V", "m1 C: V7").chord.time).toBe(0);
  });

  it("takes a cadential six-four written as I and as V for the same chord", () => {
    expect(differences("m1 C: I64", "m1 C: V").chord.time).toBe(0);
  });

  it("does not count a key as kept where it falls beyond its margin", () => {
    const outranked = reading(keyLeftAt("k", 0));
    expect(
      differencesOf(
        comparedSpansOf(timelineOf("m1 C: V"), timelineOf("m1 G: I")),
        [outranked, outranked, outranked, outranked],
        EVENT_ONSETS,
      ).hindsight.key.neither,
    ).toBe(1);
  });
});

describe("summedDifferences", () => {
  it("adds the tallies of several pieces", () => {
    const once = differencesOf(
      comparedSpansOf(timelineOf("m1 C: V"), timelineOf("m1 C: IV")),
      [reading(), reading(), reading(), reading()],
      EVENT_ONSETS,
    );
    expect(summedDifferences([once, once]).atTheTime.chord.one).toBe(2);
  });
});
