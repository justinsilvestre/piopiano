/**
 * One recorded run through a section in Learn or Perform mode.
 * `accuracy` is the number of notes played correctly, divided by the number of notes plus the number of wrong keys struck. `timing`, recorded only in Perform mode, is the share of the notes played correctly that were in time.
 * It is `undefined` in Perform mode when no note was played correctly.
 * `mistakes` are the mistakes made at each step, or `undefined` for attempts recorded before they were kept.
 * `partialFrom` is the printed number of the measure a run began at, for a run that did not go through every step of its section, such as one begun partway through.
 * Such a run is kept in the history but sets no best score or medal. Attempts recorded before this was kept count as whole.
 */

import { z } from "zod";
import { sortBy } from "#core/compare.ts";
import type { Json } from "#core/json.ts";
import { float, lookup, maybe } from "#core/schema.ts";
import type { Posix } from "#core/time.ts";
import * as Mistakes from "#state/progress/mistakes.ts";
import * as Hand from "#state/score/hand.ts";

export type Attempt = Readonly<{
  id: string;
  pieceId: string;
  sectionId: string;
  mode: Mode;
  hands: Hand.Hands;
  tempoPercent: number;
  accuracy: number;
  timing: number | undefined;
  wrongNotes: number;
  stepsPlayed: number;
  startedAt: Posix;
  durationMs: number;
  mistakes: readonly Mistakes.StepMistakes[] | undefined;
  partialFrom: number | undefined;
}>;

export type Mode = "LearnMode" | "PerformMode";

export function modeLabel(mode: Mode): string {
  switch (mode) {
    case "LearnMode":
      return "Learn";
    case "PerformMode":
      return "Perform";
  }
}

export function forSection(
  sectionId: string,
  attempts: readonly Attempt[],
): Attempt[] {
  return sortBy(
    (attempt) => -attempt.startedAt,
    attempts.filter((attempt) => attempt.sectionId === sectionId),
  );
}

export function encode(attempt: Attempt): Json {
  return {
    id: attempt.id,
    pieceId: attempt.pieceId,
    sectionId: attempt.sectionId,
    mode: modeToString(attempt.mode),
    hands: Hand.encodeHands(attempt.hands),
    tempoPercent: attempt.tempoPercent,
    accuracy: attempt.accuracy,
    wrongNotes: attempt.wrongNotes,
    stepsPlayed: attempt.stepsPlayed,
    startedAt: attempt.startedAt,
    durationMs: attempt.durationMs,
    ...(attempt.timing === undefined ? {} : { timing: attempt.timing }),
    ...(attempt.mistakes === undefined
      ? {}
      : { mistakes: attempt.mistakes.map(Mistakes.encode) }),
    ...(attempt.partialFrom === undefined
      ? {}
      : { partialFrom: attempt.partialFrom }),
  };
}

/** Older records scored timing as 1 when no note was played correctly; these decode without timing. */
export const schema = z
  .object({
    id: z.string(),
    pieceId: z.string(),
    sectionId: z.string(),
    mode: lookup({ practice: "LearnMode", play: "PerformMode" }),
    hands: Hand.handsSchema,
    tempoPercent: z.int(),
    accuracy: float,
    timing: maybe(float),
    wrongNotes: z.int(),
    stepsPlayed: z.int(),
    startedAt: z.int(),
    durationMs: z.int(),
    mistakes: maybe(z.array(Mistakes.schema)),
    partialFrom: maybe(z.int()),
  })
  .transform(withoutUnfoundedTiming) satisfies z.ZodType<Attempt>;

function withoutUnfoundedTiming(attempt: Attempt): Attempt {
  return attempt.accuracy === 0 ? { ...attempt, timing: undefined } : attempt;
}

function modeToString(mode: Mode): string {
  switch (mode) {
    case "LearnMode":
      return "practice";
    case "PerformMode":
      return "play";
  }
}
