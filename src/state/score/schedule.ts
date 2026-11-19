/**
 * Turns a run of steps into sounds at points in time, for playback.
 * Times are in seconds from the start of the run.
 */
import { range } from "#core/basics.ts";
import { map2, maximum } from "#core/list.ts";
import type { Hands } from "#state/score/hand.ts";
import type { Step as StepType } from "#state/score/step.ts";
import * as Step from "#state/score/step.ts";

export type Options = Readonly<{
  hands: Hands;
  tempoPercent: number;
}>;

export type ScheduledStep = Readonly<{
  index: number;
  atSeconds: number;
  notes: readonly ScheduledNote[];
}>;

export type ScheduledNote = Readonly<{
  midi: number;
  durationSeconds: number;
}>;

/** A metronome click. */
export type Click = Readonly<{
  atSeconds: number;
  accented: boolean;
}>;

export function build(
  options: Options,
  steps: readonly StepType[],
): readonly ScheduledStep[] {
  const gaps = gapsBetween(steps);
  return map2(
    (step, atSeconds) => scheduleStep(options, step, atSeconds),
    steps,
    startTimes(options, steps, gaps),
  );
}

/** One click on each beat that falls within the run, with the first beat of each measure accented. */
export function clicks(
  options: Options,
  steps: readonly StepType[],
): readonly Click[] {
  const gaps = gapsBetween(steps);
  const starts = startTimes(options, steps, gaps);
  const found: Click[] = [];
  const count = Math.min(steps.length, gaps.length, starts.length);
  for (let position = 0; position < count; position++)
    found.push(
      ...clicksWithin(
        options,
        steps[position] as StepType,
        gaps[position] as number,
        starts[position] as number,
      ),
    );
  return found;
}

/** The clicks on the beats from the start of a step up to, but not including, the next step. */
function clicksWithin(
  options: Options,
  step: StepType,
  gap: number,
  atSeconds: number,
): readonly Click[] {
  const offset = step.timestamp - step.measureStart;
  const beatAt = (position: number) =>
    Math.ceil(position / step.beatLength - 1.0e-6);
  const clickOn = (beat: number) =>
    ({
      atSeconds:
        atSeconds + secondsFor(options, step, beat * step.beatLength - offset),
      accented: beat === 0,
    }) satisfies Click;
  if (step.beatLength <= 0) return [];
  return range(beatAt(offset), beatAt(offset + gap) - 1).map(clickOn);
}

/** The time at which each step begins, derived from the gaps that precede it. */
function startTimes(
  options: Options,
  steps: readonly StepType[],
  gaps: readonly number[],
): readonly number[] {
  const starts: number[] = [];
  let time = 0;
  for (const gapSeconds of map2(
    (step, gap) => secondsFor(options, step, gap),
    steps,
    gaps,
  )) {
    starts.push(time);
    time += gapSeconds;
  }
  return starts;
}

/**
 * The length of each step in whole notes: the distance to the next step, or for the last
 * step the length of its longest note.
 * Where the run jumps, as at a repeat sign or past a first ending, a step lasts until the end of its measure.
 */
function gapsBetween(steps: readonly StepType[]): readonly number[] {
  const gaps: number[] = [];
  for (const [position, step] of steps.entries()) {
    const next = steps[position + 1];
    if (next === undefined) gaps.push(longestNote(step));
    else if (isJump(step, next)) gaps.push(untilMeasureEnd(steps, step));
    else gaps.push(next.timestamp - step.timestamp);
  }
  return gaps;
}

/** Whether the next step is reached other than by reading on, as when a repeat sign sends the reader back. */
function isJump(step: StepType, next: StepType): boolean {
  return (
    next.timestamp <= step.timestamp ||
    next.measureIndex > step.measureIndex + 1
  );
}

/**
 * The distance from a step to the end of its measure: to where the measure written after it begins,
 * or, when the run holds no step of that measure, to a full measure of the step's time signature.
 */
function untilMeasureEnd(steps: readonly StepType[], step: StepType): number {
  const following = steps.find(
    (each) => each.measureIndex === step.measureIndex + 1,
  );
  const { beats, beatType } = step.timeSignature;
  const end = following?.measureStart ?? step.measureStart + beats / beatType;
  return Math.max(0, end - step.timestamp);
}

function longestNote(step: StepType): number {
  return maximum(step.notes.map((note) => note.durationWholeNotes)) ?? 0.25;
}

function scheduleStep(
  options: Options,
  step: StepType,
  atSeconds: number,
): ScheduledStep {
  return {
    index: step.index,
    atSeconds,
    notes: Step.notesFor(options.hands, step)
      .filter((note) => !note.tiedFromPrevious)
      .map((note) => ({
        midi: note.midi,
        durationSeconds: secondsFor(options, step, note.durationWholeNotes),
      })),
  };
}

/**
 * Converts a duration in whole notes at a step's tempo to seconds, scaled by the tempo setting.
 * A tempo in beats per minute counts quarter notes, so one whole note lasts 240 / bpm seconds.
 */
export function secondsFor(
  options: Options,
  step: StepType,
  wholeNotes: number,
): number {
  return (
    (((wholeNotes * 240) / safeBpm(step.bpm)) * 100) /
    Math.max(1, options.tempoPercent)
  );
}

function safeBpm(bpm: number): number {
  return bpm > 0 ? bpm : 120;
}
