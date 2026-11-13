/** What a piece's attempts say about it as a whole, worked out from the attempts rather than stored. */
import { map } from "#core/dict.ts";
import { equals } from "#core/equals.ts";
import { maximum, minimum } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";

/**
 * `scores` are the scores worth showing for runs over the whole piece with both hands, as `shown` in `#state/progress/score.ts` gives them.
 * `best` is the higher of the two modes' best scores over the whole piece.
 * `practiceMs` adds up the time of every attempt on any of the piece's sections.
 */
export type PieceProgress = Readonly<{
  lastPracticedAt: Posix;
  scores: Readonly<{
    learn: Score.Score | undefined;
    perform: Score.Score | undefined;
  }>;
  best: Best | undefined;
  practiceMs: number;
}>;

/** A best score, its mode, and when it was first reached. Perform wins when the two modes are equal, since it is the harder achievement. */
export type Best = Readonly<{
  mode: Mode;
  score: Score.Score;
  reachedAt: Posix;
}>;

/** The progress of every piece with at least one attempt, by piece id. */
export function byPiece(
  attempts: readonly Attempt[],
): ReadonlyMap<string, PieceProgress> {
  const groups = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const group = groups.get(attempt.pieceId);
    if (group === undefined) groups.set(attempt.pieceId, [attempt]);
    else group.push(attempt);
  }
  for (const group of groups.values()) group.reverse();
  return map(ofPiece, groups);
}

function ofPiece(pieceId: string, attempts: readonly Attempt[]): PieceProgress {
  const wholePiece = attempts.filter(
    (attempt) => attempt.sectionId === pieceId && attempt.hands === "Both",
  );
  return {
    lastPracticedAt: maximum(attempts.map((attempt) => attempt.startedAt)) ?? 0,
    scores: Score.shown("Both", wholePiece),
    best: best(wholePiece),
    practiceMs: Score.totalDurationMs(attempts),
  };
}

function best(wholePiece: readonly Attempt[]): Best | undefined {
  const learnt = Score.best("LearnMode", "Both", wholePiece);
  const performed = Score.best("PerformMode", "Both", wholePiece);
  if (learnt !== undefined && performed !== undefined)
    return Score.isHigher(learnt, performed)
      ? bestOf("LearnMode", learnt, wholePiece)
      : bestOf("PerformMode", performed, wholePiece);
  if (learnt !== undefined) return bestOf("LearnMode", learnt, wholePiece);
  if (performed !== undefined)
    return bestOf("PerformMode", performed, wholePiece);
  return undefined;
}

function bestOf(
  mode: Mode,
  score: Score.Score,
  wholePiece: readonly Attempt[],
): Best | undefined {
  const reachedAt = minimum(
    wholePiece
      .filter(
        (attempt) =>
          attempt.mode === mode && equals(Score.ofAttempt(attempt), score),
      )
      .map((attempt) => attempt.startedAt),
  );
  return reachedAt === undefined ? undefined : { mode, score, reachedAt };
}
