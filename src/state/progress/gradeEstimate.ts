/**
 * The grade the user plays at, worked out from what they have done, for suggesting pieces.
 * Grades are 0 for Initial and 1 to 8 for Grades 1 to 8.
 */
import { maximum } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";

const recentDays = 60;

/** What the estimate is based on. */
export type Signal = "FromPieces" | "FromScalesLevel" | "NoSignal";

/**
 * Takes the current time, the known grades of pieces by piece id, the scales level if one is chosen, and the piece attempts.
 * The estimate is the highest grade among pieces performed whole with both hands to Silver or better in the last 60 days.
 * Without such a piece, it is the scales level, and without that, Initial.
 */
export function estimate(
  now: Posix,
  pieceGrades: ReadonlyMap<string, PieceGrade>,
  scalesLevel: number | undefined,
  attempts: readonly Attempt[],
): Readonly<{ grade: number; signal: Signal }> {
  const grade = performedGrade(now, pieceGrades, attempts);
  if (grade !== undefined) return { grade, signal: "FromPieces" };
  if (scalesLevel !== undefined)
    return { grade: scalesLevel, signal: "FromScalesLevel" };
  return { grade: 0, signal: "NoSignal" };
}

function performedGrade(
  now: Posix,
  pieceGrades: ReadonlyMap<string, PieceGrade>,
  attempts: readonly Attempt[],
): number | undefined {
  const since = now - recentDays * 24 * 60 * 60 * 1000;
  const pieceIds = new Set(
    attempts
      .filter(
        (attempt) =>
          attempt.startedAt >= since && isWellPerformedWhole(attempt),
      )
      .map((attempt) => attempt.pieceId),
  );
  const grades: number[] = [];
  for (const pieceId of pieceIds) {
    const pieceGrade = pieceGrades.get(pieceId);
    if (pieceGrade !== undefined) grades.push(pieceGrade.grade);
  }
  return maximum(grades);
}

function isWellPerformedWhole(attempt: Attempt): boolean {
  const medal = Score.medal(Score.ofAttempt(attempt));
  return (
    attempt.mode === "PerformMode" &&
    attempt.sectionId === attempt.pieceId &&
    attempt.hands === "Both" &&
    attempt.partialFrom === undefined &&
    (medal === "Silver" || medal === "Gold" || medal === "Perfect")
  );
}
