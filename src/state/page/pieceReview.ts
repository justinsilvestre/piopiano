/** The mistakes shown on the score after a run, or for a past attempt chosen in a section's history. */

import { range } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import { toList } from "#core/dict.ts";
import type { Json } from "#core/json.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import type { MeasureRange } from "#state/progress/troubleSpot.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Hand, Hands } from "#state/score/hand.ts";
import type { Clef } from "#state/score/notation.ts";
import {
  spellPlayedKey,
  writtenPitch,
} from "#state/score/playedKeySpelling.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as Format from "#state/ui/format.ts";

/** The mistakes of one run, with the hands it was played with and the steps it went over. */
export type Review = Readonly<{
  hands: Hands;
  /** The tempo the run was played at, as a percentage of the score's tempo. */
  tempoPercent: number;
  steps: readonly Step[];
  mistakes: readonly Mistakes.StepMistakes[];
  /**
   * Whether the run began partway into its range, one measure before where the practice of a trouble spot began,
   * so that the user came into its first measure cold.
   */
  coldStart?: boolean;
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
 * A key played wrongly at the same written step in several passes through a repeated measure is drawn once, at the first pass.
 * Each is drawn on the staff of the hand it belongs to, and carries the accidental it would be written with, if any.
 * It is placed by how many letter names it lies above (or, if negative, below) the nearest note of that hand at the step,
 * or, where that hand has no note there, the top line of its staff.
 */
export function wrongHeads(review: Review): Json[] {
  const stepsByIndex = new Map(review.steps.map((step) => [step.index, step]));
  const drawn = new Set<string>();
  return stepHeads(review, stepsByIndex)
    .filter(({ step, midi }) => {
      const key = JSON.stringify([step.measureIndex, step.timestamp, midi]);
      if (drawn.has(key)) return false;
      drawn.add(key);
      return true;
    })
    .map(({ head }) => head);
}

/** The heads of `wrongHeads` with the step and key each is drawn for, in every pass through the music. */
function stepHeads(
  review: Review,
  stepsByIndex: ReadonlyMap<number, Step>,
): { step: Step; midi: number; head: Json }[] {
  return review.mistakes.flatMap((stepMistakes) => {
    const position = review.steps.findIndex(
      (step) => step.index === stepMistakes.step,
    );
    const step = review.steps[position];
    if (step === undefined) return [];
    const referenceNotes = Mistakes.handReferenceNotes(
      review.hands,
      review.steps,
      position,
    );
    return [...new Set(stepMistakes.wrong)].flatMap((midi) => {
      const hand =
        Mistakes.handOfKey(
          midi,
          Mistakes.requiredNotes(review.hands, step),
          referenceNotes,
        ) ?? "RightHand";
      const earlierNotes = notesUpTo(stepsByIndex, step).filter(
        (note) => note.hand === hand,
      );
      const written = spellPlayedKey(
        midi,
        step.keySignature.fifths,
        earlierNotes,
      );
      const octaveShift =
        referenceNotes.find((note) => note.hand === hand)?.octaveShift ?? 0;
      const place = wrongHeadPlace(step, hand, written.pitch, octaveShift);
      return place === undefined
        ? []
        : [
            {
              step,
              midi,
              head: {
                index: step.index,
                ...place,
                ...(written.accidental === undefined
                  ? {}
                  : { accidental: accidentalSign(written.accidental) }),
                tone: "Wrong",
              },
            },
          ];
    });
  });
}

/** The written pitch of the top line of a staff with each clef the app reads. */
const TOP_LINES: Readonly<Partial<Record<Clef, Pitch.Pitch>>> = {
  Treble: { spelling: { letter: "F", alteration: 0 }, octave: 5 },
  Bass: { spelling: { letter: "A", alteration: 0 }, octave: 3 },
};

/**
 * Where to draw a head of the given pitch for a hand at a step: from the hand's note there nearest to it,
 * or else from the top line of the hand's staff, written `octaveShift` octaves lower as under an octave sign,
 * or, under a clef the app does not read, from the step's note nearest to it.
 */
function wrongHeadPlace(
  step: Step,
  hand: Hand,
  pitch: Pitch.Pitch,
  octaveShift: number,
):
  | Readonly<{ midi: number; letterSteps: number }>
  | Readonly<{ staff: "upper" | "lower"; letterSteps: number }>
  | undefined {
  const midi = Pitch.midi(pitch);
  const staff = hand === "RightHand" ? "upper" : "lower";
  const topLine = TOP_LINES[step.clefs[staff]];
  const handNotes = step.notes.filter((note) => note.hand === hand);
  const anchor = nearestNote(
    handNotes.length === 0 && topLine === undefined ? step.notes : handNotes,
    midi,
  );
  const anchorPitch =
    anchor === undefined ? undefined : writtenPitch(anchor)[0];
  if (anchor !== undefined && anchorPitch !== undefined)
    return {
      midi: anchor.midi,
      letterSteps:
        Pitch.staffPosition(pitch) - Pitch.staffPosition(anchorPitch),
    };
  if (topLine === undefined) return undefined;
  return {
    staff,
    letterSteps:
      Pitch.staffPosition(Pitch.transpose(-octaveShift, pitch)) -
      Pitch.staffPosition(topLine),
  };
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
