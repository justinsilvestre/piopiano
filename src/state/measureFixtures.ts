/** Builds pieces for tests, in 4/4 unless a measure says otherwise, from written measures, each a list of notes struck on quarter-note beats. */
import { range } from "#core/basics.ts";
import { sort } from "#core/compare.ts";
import { scanl, unique } from "#core/list.ts";
import * as Fixtures from "#state/fixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type { Barline, Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";

export type Bar = Readonly<{
  measure: Measure;
  notes: readonly Struck[];
}>;

/** Notes struck together on a beat from 0 to 3 and held for some beats. */
export type Struck = Readonly<{
  beat: number;
  beats: number;
  hand: Hand;
  midis: readonly number[];
}>;

/** A measure of quarter notes in the right hand: each pair is a beat and the notes struck on it. */
export function bar(
  notes: readonly (readonly [number, readonly number[]])[],
): Bar {
  return measureOf(
    notes.map(([beat, midis]) => ({
      beat,
      beats: 1,
      hand: "RightHand",
      midis,
    })),
  );
}

/** A measure of chords: each gives the beat, how many beats it is held, the right hand's notes, and the left hand's. */
export function chords(
  given: readonly (readonly [
    readonly [number, number],
    readonly number[],
    readonly number[],
  ])[],
): Bar {
  return measureOf(
    given.flatMap(([[beat, beats], right, left]) => [
      { beat, beats, hand: "RightHand", midis: right },
      { beat, beats, hand: "LeftHand", midis: left },
    ]),
  );
}

function measureOf(notes: readonly Struck[]): Bar {
  return {
    measure: {
      index: 0,
      number: 0,
      start: 0,
      length: 1,
      timeSignature: { beats: 4, beatType: 4 },
      keySignature: KeySignature.none,
      barline: "Single",
      startsRepeat: false,
      endsRepeat: false,
      ending: undefined,
    },
    notes,
  };
}

export function withBarline(barline: Barline, given: Bar): Bar {
  return { ...given, measure: { ...given.measure, barline } };
}

export function withFifths(fifths: number, given: Bar): Bar {
  return {
    ...given,
    measure: {
      ...given.measure,
      keySignature: { fifths, mode: undefined },
    },
  };
}

/** Gives a measure another time signature and the full length it implies. */
export function withTime(beats: number, beatType: number, given: Bar): Bar {
  return {
    ...given,
    measure: {
      ...given.measure,
      timeSignature: { beats, beatType },
      length: beats / beatType,
    },
  };
}

/** Shortens a measure to the given number of quarter-note beats, as a pickup is. */
export function asPickup(beats: number, given: Bar): Bar {
  return { ...given, measure: { ...given.measure, length: beats / 4 } };
}

export function withRepeatStart(given: Bar): Bar {
  return { ...given, measure: { ...given.measure, startsRepeat: true } };
}

export function withRepeatEnd(given: Bar): Bar {
  return { ...given, measure: { ...given.measure, endsRepeat: true } };
}

/** Places a measure inside the ending with the given number. */
export function withEnding(number: number, given: Bar): Bar {
  return { ...given, measure: { ...given.measure, ending: number } };
}

export function transposed(shift: number, given: Bar): Bar {
  return {
    ...given,
    notes: given.notes.map((struck) => ({
      ...struck,
      midis: struck.midis.map((midi) => midi + shift),
    })),
  };
}

/** The measures numbered in order, each starting where the one before it ends. */
export function measuresOf(bars: readonly Bar[]): readonly Measure[] {
  const starts = scanl((given, start) => start + given.measure.length, 0, bars);
  return range(0, bars.length - 1).map((index) =>
    placed(index, starts[index] as number, (bars[index] as Bar).measure),
  );
}

function placed(index: number, start: number, measure: Measure): Measure {
  return { ...measure, index, number: index + 1, start };
}

export function stepsOf(bars: readonly Bar[]): readonly Step[] {
  const measures = measuresOf(bars);
  return bars
    .flatMap((given, position) =>
      stepsInMeasure(measures[position] as Measure, given.notes),
    )
    .map((step, position) => ({ ...step, index: position }));
}

/** One step for each beat on which notes are struck, holding the notes of both hands. */
function stepsInMeasure(
  measure: Measure,
  notes: readonly Struck[],
): readonly Step[] {
  return unique(sort(notes.map((struck) => struck.beat))).map((beat) =>
    stepAt(
      measure,
      beat,
      notes.filter((struck) => struck.beat === beat),
    ),
  );
}

function stepAt(
  measure: Measure,
  beat: number,
  struck: readonly Struck[],
): Step {
  const plain = Fixtures.step(
    0,
    measure.start + beat / 4,
    struck.flatMap((each) =>
      each.midis.map((midi) =>
        Fixtures.lasting(each.beats / 4, each.hand, midi),
      ),
    ),
  );
  return {
    ...plain,
    measureIndex: measure.index,
    measureNumber: measure.number,
    measureStart: measure.start,
    keySignature: measure.keySignature,
    timeSignature: measure.timeSignature,
  };
}
