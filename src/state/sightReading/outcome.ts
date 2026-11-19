/**
 * What a finished sight-reading exercise amounts to: how each pattern in it was read,
 * the kind of attempt to record, and what a completed level check decides.
 */
import { filterMap } from "#core/list.ts";
import type { Posix } from "#core/time.ts";
import type { NoteResult } from "#state/play/engine.ts";
import type { Step } from "#state/score/step.ts";
import type {
  ExerciseAttempt,
  Kind,
  NoteCount,
  PatternResult,
} from "#state/sightReading/exerciseAttempt.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import type { Request } from "#state/sightReading/request.ts";
import type { Role } from "#state/sightReading/select.ts";
import * as Standing from "#state/sightReading/standing.ts";
import type { SightReading } from "#state/sightReading.ts";

type Located = readonly (readonly [string, boolean])[];

/**
 * How many of each pattern's notes were played right, given the excerpt's steps and the per-note results of a run over them.
 * Results name steps by their position among the steps. Patterns that cover none of the scored notes are left out.
 */
export function patternResults(
  steps: readonly Step[],
  patternIds: readonly string[],
  perNote: readonly NoteResult[],
): readonly PatternResult[] {
  const located: Located = filterMap((result) => {
    const step = steps[result.stepIndex];
    return step === undefined
      ? undefined
      : ([noteKey(step.index, result.midi), result.correct] as const);
  }, perNote);
  return filterMap(
    (patternId) => resultFor(steps, located, patternId),
    patternIds,
  );
}

function noteKey(stepIndex: number, midi: number): string {
  return `${stepIndex},${midi}`;
}

function resultFor(
  steps: readonly Step[],
  located: Located,
  patternId: string,
): PatternResult | undefined {
  const covered = new Set(
    Pattern.covers(patternId, steps).map((ref) =>
      noteKey(ref.stepIndex, ref.midi),
    ),
  );
  const judged = located.filter(([key]) => covered.has(key));
  if (judged.length === 0) return undefined;
  const signature = new Set(
    Pattern.signatureNotes(patternId, steps).map((ref) =>
      noteKey(ref.stepIndex, ref.midi),
    ),
  );
  return {
    patternId,
    ...countOf(judged),
    signatureNotes:
      signature.size === 0
        ? undefined
        : countOf(judged.filter(([key]) => signature.has(key))),
  };
}

function countOf(judged: Located): NoteCount {
  return {
    correct: judged.filter(([, correct]) => correct).length,
    total: judged.length,
  };
}

/**
 * The kind of attempt a newly chosen exercise is recorded as, given what the user asked for and the exercise's part in the set.
 * An exercise read again is always recorded as a `Repeat`.
 */
export function attemptKind(request: Request, role: Role): Kind {
  if (request.kind === "LevelCheck") return "LevelCheck";
  if (request.kind === "Placement") return "Placement";
  if (role.kind === "Check") return "LevelCheck";
  if (role.kind === "Stretch") return "Stretch";
  if (request.kind === "DailySet") return "Daily";
  if (request.kind === "RepeatExercise") return "Repeat";
  if (request.kind === "ViewAttempt") return "Repeat";
  return "Extra";
}

/**
 * The verdict on a completed level check and, when it passed, the options with the level raised by one, as of the given time.
 */
export function afterLevelCheck(
  now: Posix,
  sightReading: SightReading,
  attempts: readonly ExerciseAttempt[],
): Readonly<{
  passed: boolean;
  fellShort: readonly string[];
  raised: SightReading | undefined;
}> {
  const verdict = Standing.levelCheckVerdict(attempts);
  return {
    passed: verdict.passed,
    fellShort: verdict.fellShort,
    raised: verdict.passed
      ? {
          ...sightReading,
          level: Math.min(Level.last, sightReading.level + 1),
          levelSetAt: now,
        }
      : undefined,
  };
}

/**
 * The options with the level the placement ended at, as of the given time.
 */
export function afterPlacement(
  now: Posix,
  level: number,
  sightReading: SightReading,
): SightReading {
  return { ...sightReading, level, levelSetAt: now };
}
