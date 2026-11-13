/**
 * The timing of a run in Perform mode: a count-in of one measure of clicks, then every step at a steady tempo.
 * Times are in seconds from the playback origin, the moment the count-in starts.
 */
import { range } from "#core/basics.ts";
import type * as Engine from "#state/play/engine.ts";
import * as Hand from "#state/score/hand.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import type { Click, Options, ScheduledStep } from "#state/score/schedule.ts";
import * as Schedule from "#state/score/schedule.ts";
import type { Step } from "#state/score/step.ts";

/**
 * Everything needed to start a run.
 * `dueTimes` holds the time each step is due, in the order of the steps.
 * `accompaniment` is the schedule to send for playback: every step, carrying only the notes of the hands the user is not playing,
 * then a silent step with an index no step has, when the last step's match window closes.
 * `pieceClicks` are the metronome clicks during the piece, for when the metronome is on.
 */
export type Plan = Readonly<{
  countInSeconds: number;
  countInClicks: readonly Click[];
  pieceClicks: readonly Click[];
  dueTimes: readonly number[];
  accompaniment: readonly ScheduledStep[];
  config: Engine.Config;
}>;

/**
 * Plans a run of the given steps, which the user plays with `options.hands`.
 * The count-in lasts one measure of the given time signature, at the first step's tempo.
 */
export function plan(
  timeSignature: TimeSignature,
  options: Options,
  steps: readonly Step[],
): Plan {
  return planWithTolerance(0.25, timeSignature, options, steps);
}

/** Plans a run as `plan` does, counting a correct note as in time within the given fraction of a beat. */
export function planWithTolerance(
  toleranceBeats: number,
  timeSignature: TimeSignature,
  options: Options,
  steps: readonly Step[],
): Plan {
  const countIn = countInSecondsFor(timeSignature, options, steps);
  const scheduled = accompanimentFor(options, steps).map((step) => ({
    ...step,
    atSeconds: step.atSeconds + countIn,
  }));
  const engineConfig = config(toleranceBeats, options, steps);
  return {
    countInSeconds: countIn,
    countInClicks: countInClicks(timeSignature, options, steps),
    pieceClicks: Schedule.clicks(options, steps).map((click) => ({
      ...click,
      atSeconds: click.atSeconds + countIn,
    })),
    dueTimes: scheduled.map((step) => step.atSeconds),
    accompaniment: [
      ...scheduled,
      ...closingStep(engineConfig.matchWindow, scheduled),
    ],
    config: engineConfig,
  };
}

/**
 * A silent step once the last step's match window has closed, so that playback lasts until then.
 * Its index belongs to no step of the run.
 */
function closingStep(
  matchWindow: number,
  scheduled: readonly ScheduledStep[],
): ScheduledStep[] {
  const last = scheduled[scheduled.length - 1];
  return last === undefined
    ? []
    : [
        {
          index: last.index + 1,
          atSeconds: last.atSeconds + matchWindow,
          notes: [],
        },
      ];
}

function countInSecondsFor(
  timeSignature: TimeSignature,
  options: Options,
  steps: readonly Step[],
): number {
  const first = steps[0];
  return first === undefined
    ? 0
    : Schedule.secondsFor(options, first, measureLength(timeSignature));
}

/** A beat at the chosen tempo: how many seconds it lasts, and how many of them make a measure. */
export type Beat = Readonly<{
  seconds: number;
  perMeasure: number;
}>;

/** The beat at the first step, in its own time signature. Compound meters such as 6/8 count dotted beats. */
export function beat(
  options: Options,
  steps: readonly Step[],
): Beat | undefined {
  const first = steps[0];
  return first === undefined
    ? undefined
    : beatIn(first.timeSignature, options, first);
}

function beatIn(
  timeSignature: TimeSignature,
  options: Options,
  step: Step,
): Beat {
  return {
    seconds: Schedule.secondsFor(options, step, step.beatLength),
    perMeasure: Math.max(
      1,
      Math.round(measureLength(timeSignature) / step.beatLength),
    ),
  };
}

/** One click on each beat of the count-in measure, the first accented. */
function countInClicks(
  timeSignature: TimeSignature,
  options: Options,
  steps: readonly Step[],
): Click[] {
  const first = steps[0];
  if (first === undefined) return [];
  const { seconds, perMeasure } = beatIn(timeSignature, options, first);
  return range(0, perMeasure - 1).map((index) => ({
    atSeconds: index * seconds,
    accented: index === 0,
  }));
}

/**
 * Lets a key belong to a step when it is struck within half a beat of the step's due time,
 * and counts it as in time within the given fraction of a beat, at the first step's tempo.
 */
function config(
  toleranceBeats: number,
  options: Options,
  steps: readonly Step[],
): Engine.Config {
  const first = steps[0];
  const beatSeconds =
    first === undefined
      ? 0
      : Schedule.secondsFor(options, first, first.beatLength);
  return {
    hands: options.hands,
    matchWindow: beatSeconds / 2,
    timingTolerance: beatSeconds * toleranceBeats,
  };
}

function measureLength(timeSignature: TimeSignature): number {
  return timeSignature.beats / Math.max(1, timeSignature.beatType);
}

/** Every step, carrying only the notes of the hands the user is not playing, so that the bridge still reports each step. */
function accompanimentFor(
  options: Options,
  steps: readonly Step[],
): readonly ScheduledStep[] {
  const otherHands = Hand.other(options.hands);
  return otherHands === undefined
    ? Schedule.build(options, steps).map((step) => ({ ...step, notes: [] }))
    : Schedule.build({ ...options, hands: otherHands }, steps);
}
