/** Builders for piece attempts in tests. Every attempt starts as a run over the whole piece with both hands, at time 0. */
import { idiv } from "#core/basics.ts";
import type { Attempt } from "#state/progress/attempt.ts";

const dayMillis = 24 * 60 * 60 * 1000;

/** A Learn run over the whole piece with the given accuracy. */
export function learn(pieceId: string, accuracy: number): Attempt {
  return {
    id: "a",
    pieceId,
    sectionId: pieceId,
    mode: "LearnMode",
    hands: "Both",
    tempoPercent: 100,
    accuracy,
    timing: undefined,
    wrongNotes: 1,
    stepsPlayed: 10,
    startedAt: 0,
    durationMs: 1000,
    mistakes: undefined,
    partialFrom: undefined,
  };
}

/** A Perform run over the whole piece at full speed, all in time, that scores the given accuracy. */
export function perform(pieceId: string, accuracy: number): Attempt {
  return { ...learn(pieceId, accuracy), mode: "PerformMode", timing: 1 };
}

/** Starts the attempt at noon UTC on the given day, counted from 1 January 1970. */
export function atDay(day: number, attempt: Attempt): Attempt {
  return { ...attempt, startedAt: day * dayMillis + idiv(dayMillis, 2) };
}

export function onSection(sectionId: string, attempt: Attempt): Attempt {
  return { ...attempt, sectionId };
}
