/** What the score view works out for the score sheet and the status line. */

import { z } from "zod";
import type { Json } from "#core/json.ts";
import { float } from "#core/schema.ts";
import type {
  CursorBox,
  MeasureBox,
  Model,
  RangePick,
} from "#state/page/piece.ts";
import * as PieceDivision from "#state/page/pieceDivision.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { Marks } from "#state/play/engine.ts";
import * as Engine from "#state/practice/engine.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Step from "#state/score/step.ts";

export function divisionsAttribute(rangePick: RangePick): string {
  return rangePick.kind === "Dividing" ? rangePick.divisions.join(",") : "";
}

/** Where each part of a division that keeps a suggested section's measures begins, as its first measure's number and its letter, such as "9=B,17=A′". */
export function suggestionStartsAttribute(rangePick: RangePick): string {
  if (rangePick.kind !== "Dividing") return "";
  return PieceDivision.parts(rangePick, [])
    .flatMap((part) =>
      part.suggested === undefined
        ? []
        : [`${part.first}=${part.suggested.label}`],
    )
    .join(",");
}

/** Decodes where a measure is drawn, from the `box` of a `measure-selected` event's detail. */
export const measureBoxSchema = z.object({
  left: float,
  top: float,
  width: float,
  height: float,
}) satisfies z.ZodType<MeasureBox>;

/** Decodes where the cursor is drawn, from a `cursor-placed` event's detail. */
export const cursorBoxSchema = z.object({
  left: float,
  top: float,
  bottom: float,
}) satisfies z.ZodType<CursorBox>;

export function cursorState(model: Model): string {
  const { activity } = model;
  switch (activity.kind) {
    case "Learning":
      return model.wrongMidi === undefined ? "waiting" : "wrong";
    case "Listening":
    case "Performing":
      return "playing";
    default:
      return "idle";
  }
}

/**
 * The marks on the note heads: in Learn mode those of the keys played at the step the run is waiting for, in Perform mode those under the cursor and of the steps the cursor has passed,
 * and outside a run the mistakes being reviewed.
 * With one hand practiced alone, each step's marks list the keys of that hand's notes as `practiced`, so that a wrong key marks only those.
 */
export function encodeMarks(model: Model): Json {
  const { activity } = model;
  if (activity.kind === "Performing") return encodePerformMarks(activity);
  const marks = {
    correct: model.correctMidis,
    wrong: model.wrongMidi === undefined ? [] : [model.wrongMidi],
    missed: [],
  } satisfies Marks;
  const reviewed =
    model.review === undefined ? [] : PieceReview.marks(model.review);
  const awaited =
    activity.kind === "Learning"
      ? Engine.currentStep(activity.engine)
      : undefined;
  const practiced = practicedKeys(model.hands, awaited);
  // While one hand rests and the cursor follows the other, the step waited for lies ahead of the cursor.
  if (awaited === undefined || awaited.index === model.cursor)
    return { ...stepMarksFields(marks, practiced), earlier: reviewed };
  return {
    ...stepMarksFields({ correct: [], wrong: [], missed: [] }, undefined),
    earlier: [
      ...reviewed,
      encodeEarlierMarks({ index: awaited.index, marks }, practiced),
    ],
  };
}

function encodePerformMarks(run: PiecePlay.Run): Json {
  const { hands } = run.engine.config;
  const current =
    run.position === undefined ? undefined : run.steps[run.position];
  return {
    ...stepMarksFields(PiecePlay.marks(run), practicedKeys(hands, current)),
    earlier: PiecePlay.earlierMarks(run).map((earlier, position) =>
      encodeEarlierMarks(earlier, practicedKeys(hands, run.steps[position])),
    ),
  };
}

/** The keys of a step's notes for the hand practiced alone, or `undefined` when both hands are practiced. */
function practicedKeys(
  hands: Hands,
  step: Step.Step | undefined,
): number[] | undefined {
  return hands === "Both" || step === undefined
    ? undefined
    : Step.notesFor(hands, step).map((note) => note.midi);
}

/** The note heads drawn for the wrong keys of the mistakes being reviewed, outside a Perform run. */
export function encodeGhosts(model: Model): Json {
  if (model.activity.kind === "Performing" || model.review === undefined)
    return [];
  return PieceReview.wrongHeads(model.review);
}

function stepMarksFields(marks: Marks, practiced: number[] | undefined) {
  return {
    correct: marks.correct,
    wrong: marks.wrong,
    missed: marks.missed,
    ...(practiced === undefined ? {} : { practiced }),
  } satisfies Json;
}

function encodeEarlierMarks(
  earlier: PiecePlay.EarlierMarks,
  practiced: number[] | undefined,
): Json {
  return { index: earlier.index, ...stepMarksFields(earlier.marks, practiced) };
}
