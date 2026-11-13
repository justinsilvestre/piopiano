/** What the score view works out for the score sheet and the status line. */

import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import type {
  CursorBox,
  MeasureBox,
  Model,
  RangePick,
  ScoreInfo,
  SuggestionList,
} from "#state/page/piece.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import type { Marks } from "#state/play/engine.ts";
import * as Measure from "#state/score/measure.ts";
import * as Step from "#state/score/step.ts";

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
export const measureBoxDecoder: D.Decoder<MeasureBox> = D.combine<MeasureBox>({
  left: D.field("left", D.float),
  top: D.field("top", D.float),
  width: D.field("width", D.float),
  height: D.field("height", D.float),
});

/** Decodes where the cursor is drawn, from a `cursor-placed` event's detail. */
export const cursorBoxDecoder: D.Decoder<CursorBox> = D.combine<CursorBox>({
  left: D.field("left", D.float),
  top: D.field("top", D.float),
  bottom: D.field("bottom", D.float),
});

/** Decodes the detail of a `score-loaded` event. */
export const scoreInfoDecoder: D.Decoder<ScoreInfo> = D.combine<ScoreInfo>({
  steps: D.field("steps", Step.listDecoder),
  measures: D.field("measures", Measure.listDecoder),
  firstMeasure: D.field("firstMeasure", D.int),
  lastMeasure: D.field("lastMeasure", D.int),
});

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

/** The marks on the note heads: those under the cursor, and in Perform mode those of the steps the cursor has passed. */
export function encodeMarks(model: Model): Json {
  const { activity } = model;
  if (activity.kind === "Performing")
    return {
      ...stepMarksFields(PiecePlay.marks(activity)),
      earlier: PiecePlay.earlierMarks(activity).map(encodeEarlierMarks),
    };
  return {
    ...stepMarksFields({
      correct: model.correctMidis,
      wrong: model.wrongMidi === undefined ? [] : [model.wrongMidi],
      missed: [],
    }),
    earlier: [],
  };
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
