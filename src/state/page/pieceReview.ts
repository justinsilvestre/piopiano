/** The mistakes shown on the score after a run, or for a past attempt chosen in a section's history. */

import { range } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { toList } from "#core/dict.ts";
import type { Json } from "#core/json.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Hands } from "#state/score/hand.ts";
import {
  spellPlayedKey,
  writtenPitch,
} from "#state/score/playedKeySpelling.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as Format from "#state/ui/format.ts";

/** The mistakes of one run, with the hands it was played with and the steps it went over. */
export type Review = Readonly<{
  hands: Hands;
  steps: readonly Step[];
  mistakes: readonly Mistakes.StepMistakes[];
}>;

/** The measures with mistakes, by printed number in ascending order, each with its number of mistakes. */
export function measureCounts(review: Review): [number, number][] {
  return toList(
    Mistakes.measureMistakeCounts(review.hands, review.steps, review.mistakes),
  );
}

/** The printed number of the first measure with mistakes, or `undefined` when there are none. */
export function firstMeasure(review: Review): number | undefined {
  return measureCounts(review)[0]?.[0];
}

/** The review narrowed to the steps of the given measures and their mistakes. */
export function within(measures: MeasureRange, review: Review): Review {
  const steps = review.steps.filter(
    (step) =>
      step.measureNumber >= measures.first &&
      step.measureNumber <= measures.last,
  );
  const indices = new Set(steps.map((step) => step.index));
  return {
    ...review,
    steps,
    mistakes: review.mistakes.filter((stepMistakes) =>
      indices.has(stepMistakes.step),
    ),
  };
}

/** Each measure with mistakes and its count, such as "5:2,12:1", or nothing when there is no review. */
export function mistakeMeasuresAttribute(review: Review | undefined): string {
  return review === undefined
    ? ""
    : measureCounts(review)
        .map(([measure, count]) => `${measure}:${count}`)
        .join(",");
}

/**
 * Where the mistakes were made, as in "Mistakes in measures 5–7 and 12", or `undefined` when there were none.
 * Three or more consecutive measures are named as a range.
 */
export function measuresSentence(review: Review): string | undefined {
  const measures = measureCounts(review).map(([measure]) => measure);
  if (measures.length === 0) return undefined;
  const ranges = consecutiveRuns(measures).flatMap(([first, last]) =>
    last - first >= 2
      ? [`${first}–${last}`]
      : range(first, last).map((measure) => String(measure)),
  );
  return `Mistakes in ${measures.length === 1 ? "measure" : "measures"} ${Format.joinWithAnd(ranges)}`;
}

/** Ascending numbers grouped into runs of consecutive numbers, each given by its first and last number. */
function consecutiveRuns(numbers: readonly number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const number of numbers) {
    const previous = runs.at(-1);
    if (previous !== undefined && previous[1] === number - 1)
      previous[1] = number;
    else runs.push([number, number]);
  }
  return runs;
}

/**
 * The marks for the steps with mistakes, in the form the score sheet paints earlier steps in:
 * missed notes as missed. Notes played right are left unmarked, and wrong keys are drawn by `wrongHeads`.
 */
export function marks(review: Review): Json[] {
  return review.mistakes.map((stepMistakes) => ({
    index: stepMistakes.step,
    correct: [],
    wrong: [],
    missed: stepMistakes.missed,
  }));
}

/**
 * A note head for each key played wrongly at a step, once however often it was played, in the form of the score sheet's `ghosts`.
 * Each is placed by how many letter names it lies above (or, if negative, below) the step's note nearest to it,
 * and carries the accidental it would be written with, if any.
 */
export function wrongHeads(review: Review): Json[] {
  const stepsByIndex = new Map(review.steps.map((step) => [step.index, step]));
  return review.mistakes.flatMap((stepMistakes) => {
    const step = stepsByIndex.get(stepMistakes.step);
    if (step === undefined) return [];
    return [...new Set(stepMistakes.wrong)].flatMap((midi) =>
      wrongHead(stepsByIndex, step, midi),
    );
  });
}

function wrongHead(
  stepsByIndex: ReadonlyMap<number, Step>,
  step: Step,
  midi: number,
): Json[] {
  const anchor = nearestNote(step.notes, midi);
  const anchorPitch =
    anchor === undefined ? undefined : writtenPitch(anchor)[0];
  if (anchor === undefined || anchorPitch === undefined) return [];
  const earlierNotes = notesUpTo(stepsByIndex, step).filter(
    (note) => note.hand === anchor.hand,
  );
  const written = spellPlayedKey(midi, step.keySignature.fifths, earlierNotes);
  return [
    {
      index: step.index,
      midi: anchor.midi,
      letterSteps:
        Pitch.staffPosition(written.pitch) - Pitch.staffPosition(anchorPitch),
      ...(written.accidental === undefined
        ? {}
        : { accidental: accidentalSign(written.accidental) }),
      tone: "Wrong",
    },
  ];
}

function nearestNote(notes: readonly Note[], midi: number): Note | undefined {
  return sortBy((note) => Math.abs(note.midi - midi), notes)[0];
}

/** The notes written in a step's measure up to and including the step, in order. */
function notesUpTo(
  stepsByIndex: ReadonlyMap<number, Step>,
  step: Step,
): readonly Note[] {
  const earlier = [...stepsByIndex.values()].filter(
    (each) =>
      each.measureIndex === step.measureIndex &&
      each.timestamp <= step.timestamp,
  );
  return sortBy((each) => each.timestamp, earlier).flatMap(
    (each) => each.notes,
  );
}

function accidentalSign(alteration: number): string {
  if (alteration > 0) return "♯".repeat(alteration);
  if (alteration < 0) return "♭".repeat(-alteration);
  return "♮";
}
