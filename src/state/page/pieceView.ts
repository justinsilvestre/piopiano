/** What the score view works out for the score sheet and the status line. */

import { z } from "zod";
import type { Json } from "#core/json.ts";
import { float } from "#core/schema.ts";
import type {
  CursorBox,
  MeasureBox,
  Model,
  RangePick,
  SuggestionList,
} from "#state/page/piece.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import type { Marks } from "#state/play/engine.ts";
import * as Engine from "#state/practice/engine.ts";

export function divisionsAttribute(rangePick: RangePick): string {
  return rangePick.kind === "Dividing" ? rangePick.divisions.join(",") : "";
}

/** Where each suggested section begins, as its first measure's number and its letter, such as "9=B,17=A′". */
export function suggestionStartsAttribute(suggestions: SuggestionList): string {
  return suggestions.kind === "Listed"
    ? suggestions.value
        .map((suggested) => `${suggested.startMeasure}=${suggested.label}`)
        .join(",")
    : "";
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
 */
export function encodeMarks(model: Model): Json {
  const { activity } = model;
  if (activity.kind === "Performing")
    return {
      ...stepMarksFields(PiecePlay.marks(activity)),
      earlier: PiecePlay.earlierMarks(activity).map(encodeEarlierMarks),
    };
  const marks = {
    correct: model.correctMidis,
    wrong: model.wrongMidi === undefined ? [] : [model.wrongMidi],
    missed: [],
  } satisfies Marks;
  const reviewed =
    model.review === undefined ? [] : PieceReview.marks(model.review);
  const awaited = awaitedStepIndex(model);
  // While one hand rests and the cursor follows the other, the step waited for lies ahead of the cursor.
  if (awaited === undefined || awaited === model.cursor)
    return { ...stepMarksFields(marks), earlier: reviewed };
  return {
    ...stepMarksFields({ correct: [], wrong: [], missed: [] }),
    earlier: [...reviewed, encodeEarlierMarks({ index: awaited, marks })],
  };
}

/** The index of the step a Learn run is waiting for, or `undefined` outside a Learn run. */
function awaitedStepIndex(model: Model): number | undefined {
  return model.activity.kind === "Learning"
    ? Engine.currentStep(model.activity.engine)?.index
    : undefined;
}

/** The note heads drawn for the wrong keys of the mistakes being reviewed, outside a Perform run. */
export function encodeGhosts(model: Model): Json {
  if (model.activity.kind === "Performing" || model.review === undefined)
    return [];
  return PieceReview.wrongHeads(model.review);
}

function stepMarksFields(marks: Marks) {
  return {
    correct: marks.correct,
    wrong: marks.wrong,
    missed: marks.missed,
  } satisfies Json;
}

function encodeEarlierMarks(earlier: PiecePlay.EarlierMarks): Json {
  return { index: earlier.index, ...stepMarksFields(earlier.marks) };
}
