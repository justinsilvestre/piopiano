import { describe, expect, it } from "vitest";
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
import {
  agreedReadingsOf,
  agreedStretchesOfLabels,
  agreedStretchesOfSpans,
  summedAgreedFigures,
} from "./agreed-readings";

const EVENT_ONSETS = [0, 0.25, 0.5, 0.75];
const SPANS = new Map<number, MeasureSpan>([[1, { start: 0, length: 1 }]]);

/** C major throughout; a G-major triad preferred over the whole measure, with an E-minor triad live behind it. */
function snapshot() {
  const hypotheses: Hypothesis[] = [
    keyForTest("k", [0, undefined]),
    { ...chordForTest("g", [0, undefined]), chord: chord("G") },
    { ...chordForTest("e", [0, undefined]), chord: chord("E", "Minor") },
  ];
  return {
    hypotheses: new Map(hypotheses.map((each) => [each.id, each])),
    likelihoods: new Map([["e", 0.5]]),
    rankings: {
      Key: { best: [{ id: "k", from: 0, to: 4 }], alternatives: [], margin: 1 },
      Chord: {
        best: [{ id: "g", from: 0, to: 4 }],
        alternatives: [],
        margin: 1,
      },
    },
  };
}

const SNAPSHOTS = [snapshot(), snapshot(), snapshot(), snapshot()];

const placed = (text: string) => placeLabels(readRomanText(text), SPANS);

const ofTwo = (one: string, other: string) =>
  agreedReadingsOf(
    agreedStretchesOfSpans(
      comparedSpansOf(
        expertTimelineOf(placed(one), SPANS),
        expertTimelineOf(placed(other), SPANS),
      ),
    ),
    SNAPSHOTS,
    EVENT_ONSETS,
  );

describe("agreedReadingsOf", () => {
  it("counts the time during which the experts name the same chord", () => {
    expect(ofTwo("m1 C: V", "m1 C: V7").figures.hindsight.chord.time).toBe(1);
  });

  it("leaves out the time during which they name different chords", () => {
    expect(ofTwo("m1 C: V", "m1 C: IV").figures.hindsight.chord.time).toBe(0);
  });

  it("counts the time their shared chord is preferred", () => {
    expect(ofTwo("m1 C: V", "m1 C: V").figures.atTheTime.chord.Preferred).toBe(
      1,
    );
  });

  it("counts the time their shared chord is ranked behind another", () => {
    expect(
      ofTwo("m1 C: iii", "m1 C: iii").figures.hindsight.chord.RankedBehind,
    ).toBe(1);
  });

  it("weights the likelihood of the shared reading by time", () => {
    expect(
      ofTwo("m1 C: iii", "m1 C: iii").figures.hindsight.chord.likelihood,
    ).toBe(0.5);
  });

  it("joins the events of one stretch the engine does not prefer into one place", () => {
    expect(ofTwo("m1 C: ii", "m1 C: ii").places).toHaveLength(1);
  });

  it("says what the engine prefers where it prefers another reading", () => {
    expect(ofTwo("m1 C: ii", "m1 C: ii").places[0]?.parts[0]?.heard).toBe(
      "G Major (–) in C major",
    );
  });

  it("counts the places where it never offers their shared chord", () => {
    expect(
      ofTwo("m1 C: ii", "m1 C: ii").figures.partings.chord.places.NeverOffered,
    ).toBe(1);
  });

  it("counts the time their shared chord is offered behind another in hindsight as not preferred", () => {
    expect(
      ofTwo("m1 C: iii", "m1 C: iii").figures.partings.chord.NotPreferred,
    ).toBe(1);
  });

  it("counts the time their shared chord is offered at neither moment as never offered", () => {
    expect(
      ofTwo("m1 C: ii", "m1 C: ii").figures.partings.chord.NeverOffered,
    ).toBe(1);
  });

  it("measures one expert's readings against all of their time", () => {
    expect(
      agreedReadingsOf(
        agreedStretchesOfLabels(placed("m1 C: V")),
        SNAPSHOTS,
        EVENT_ONSETS,
      ).figures.hindsight.key.Preferred,
    ).toBe(1);
  });
});

describe("summedAgreedFigures", () => {
  it("adds the partings of several pieces", () => {
    const { figures } = ofTwo("m1 C: V", "m1 C: V");
    expect(
      summedAgreedFigures([figures, figures]).partings.chord.Preferred,
    ).toBe(2);
  });

  it("adds the figures of several pieces", () => {
    const { figures } = ofTwo("m1 C: V", "m1 C: V");
    expect(summedAgreedFigures([figures, figures]).hindsight.chord.time).toBe(
      2,
    );
  });
});
