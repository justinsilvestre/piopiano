import * as D from "#core/decode.ts";
import { filterMap, groupWhile } from "#core/list.ts";
import type { Bar } from "#state/measureFixtures.ts";
import { chords, measuresOf, stepsOf } from "#state/measureFixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Step } from "#state/score/step.ts";
import * as HandMeasurement from "#state/sightReading/handMeasurement.ts";
import type { HandFit } from "#state/sightReading/level.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as Part from "#state/sightReading/part.ts";
import * as Segment from "#state/sightReading/segment.ts";

describe("SightReading.HandMeasurement, with what SightReading.Measured works out", () => {
  it("takes the range of the hand's notes as its span", () => {
    expect(measured("RightHand", repeat(4, tune))?.span).toBe(7);
  });

  it("takes the longest leap within the hand alone", () => {
    expect(measured("LeftHand", repeat(4, tune))?.longestLeap).toBe(12);
  });

  it("gives the hand its share of the notes per measure", () => {
    expect(measured("LeftHand", repeat(4, tune))?.notesPerMeasure).toBe(2);
  });

  it("counts the different pitches the hand plays", () => {
    expect(measured("RightHand", repeat(4, tune))?.distinctPitches).toBe(4);
  });

  it("counts the measures that repeat an earlier one", () => {
    expect(measured("RightHand", repeat(4, tune))?.repeatedMeasures).toBe(3);
  });

  it("counts no repeats when every measure differs", () => {
    expect(
      measured(
        "RightHand",
        [0, 2, 4, 5].map((offset) => chords([[[0, 4], [60 + offset], [48]]])),
      )?.repeatedMeasures,
    ).toBe(0);
  });

  it("gives nothing for a hand that does not play", () => {
    expect(
      measured("LeftHand", repeat(4, chords([[[0, 4], [60], []]]))),
    ).toBeUndefined();
  });

  it("takes a part the segment marks as leading on as ending on a pickup", () => {
    expect(
      measuredIn(
        (segment) => ({ ...segment, leadsOn: ["RightHand"] }),
        "RightHand",
        repeat(4, tune),
      )?.endsOnPickup,
    ).toBe(true);
  });

  it("takes a part the segment marks as tied in as starting on a tail", () => {
    expect(
      measuredIn(
        (segment) => ({ ...segment, tiedIn: ["RightHand"] }),
        "RightHand",
        repeat(4, tune),
      )?.startsOnTail,
    ).toBe(true);
  });

  it("leaves a hand the segment does not mark as ending where it does", () => {
    expect(
      measuredIn(
        (segment) => ({ ...segment, leadsOn: ["RightHand"] }),
        "LeftHand",
        repeat(4, tune),
      )?.endsOnPickup,
    ).toBe(false);
  });

  it("decodes what it encodes", () => {
    const hand = measured("RightHand", repeat(4, tune));
    expect(hand && decodedFrom(HandMeasurement.encode(hand))).toEqual(hand);
  });
});

function repeat<T>(count: number, item: T): T[] {
  return Array.from({ length: count }, () => item);
}

function decodedFrom(json: unknown): HandFit | undefined {
  const result = D.decodeValue(HandMeasurement.decoder, json);
  return result.ok ? result.value : undefined;
}

const tune: Bar = chords([
  [[0, 1], [60], [48]],
  [[1, 1], [62], []],
  [[2, 1], [64], [36]],
  [[3, 1], [67], []],
]);

function measured(hand: Hand, bars: readonly Bar[]): HandFit | undefined {
  return measuredIn((segment) => segment, hand, bars);
}

/** Measures a hand of the first candidate of the bars after changing its segment. */
function measuredIn(
  change: (segment: Segment.Segment) => Segment.Segment,
  hand: Hand,
  bars: readonly Bar[],
): HandFit | undefined {
  const measures = measuresOf(bars);
  const steps = stepsOf(bars);
  const segment = Segment.candidates([4], measures, steps)[0];
  return segment === undefined
    ? undefined
    : Measured.handFit(
        change(segment),
        undefined,
        hand,
        Measured.ofParts(filterMap(Part.ofSteps, measureSteps(steps))),
      );
}

function measureSteps(steps: readonly Step[]): (readonly Step[])[] {
  return groupWhile((a, b) => a.measureIndex === b.measureIndex, steps).map(
    ([first, rest]) => [first, ...rest],
  );
}
