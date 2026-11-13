/**
 * One recorded run through a section in Learn or Perform mode.
 * `accuracy` is the share of notes played correctly. `timing`, recorded only in Perform mode, is the share of those that were in time.
 * It is `undefined` in Perform mode when no note was played correctly.
 */
import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";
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
  };
}

/** Older records scored timing as 1 when no note was played correctly; these decode without timing. */
export const decoder: D.Decoder<Attempt> = D.map(
  withoutUnfoundedTiming,
  D.combine<Attempt>({
    id: D.field("id", D.string),
    pieceId: D.field("pieceId", D.string),
    sectionId: D.field("sectionId", D.string),
    mode: D.field("mode", modeDecoder()),
    hands: D.field("hands", Hand.handsDecoder),
    tempoPercent: D.field("tempoPercent", D.int),
    accuracy: D.field("accuracy", D.float),
    timing: D.maybe(D.field("timing", D.float)),
    wrongNotes: D.field("wrongNotes", D.int),
    stepsPlayed: D.field("stepsPlayed", D.int),
    startedAt: D.field("startedAt", D.int),
    durationMs: D.field("durationMs", D.int),
  }),
);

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

function modeDecoder(): D.Decoder<Mode> {
  return D.andThen((value: string) => {
    switch (value) {
      case "practice":
        return D.succeed<Mode>("LearnMode");
      case "play":
        return D.succeed<Mode>("PerformMode");
      default:
        return D.fail<Mode>(`Unknown mode: ${value}`);
    }
  }, D.string);
}
