/**
 * One recorded performance of a sight-reading exercise.
 * Standing, streaks, and today's set are derived from these records.
 * `timing` is `undefined` when no note was played correctly, since there is then nothing to time.
 */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";

export type ExerciseAttempt = Readonly<{
  id: string;
  exerciseId: string;
  kind: Kind;
  notes: number;
  timing: number | undefined;
  flow: number;
  patternResults: readonly PatternResult[];
  tempoBpm: number;
  startedAt: Posix;
  durationMs: number;
}>;

export type Kind =
  | "Daily"
  | "Extra"
  | "Stretch"
  | "Repeat"
  | "Placement"
  | "LevelCheck";

/** How many of a pattern's notes were played correctly. */
export type PatternResult = Readonly<{
  patternId: string;
  correct: number;
  total: number;
}>;

export function encode(attempt: ExerciseAttempt): Json {
  return {
    id: attempt.id,
    exerciseId: attempt.exerciseId,
    kind: kindToString(attempt.kind),
    notes: attempt.notes,
    flow: attempt.flow,
    patternResults: attempt.patternResults.map(encodePatternResult),
    tempoBpm: attempt.tempoBpm,
    startedAt: attempt.startedAt,
    durationMs: attempt.durationMs,
    ...(attempt.timing === undefined ? {} : { timing: attempt.timing }),
  };
}

/**
 * Records without pattern results decode with an empty list.
 * Older records scored timing as 1 when no note was played correctly; these decode without timing.
 */
export const decoder: D.Decoder<ExerciseAttempt> = D.map(
  withoutUnfoundedTiming,
  D.combine<ExerciseAttempt>({
    id: D.field("id", D.string),
    exerciseId: D.field("exerciseId", D.string),
    kind: D.field("kind", kindDecoder()),
    notes: D.field("notes", D.float),
    timing: D.maybe(D.field("timing", D.float)),
    flow: D.field("flow", D.float),
    patternResults: patternResultsDecoder(),
    tempoBpm: D.field("tempoBpm", D.int),
    startedAt: D.field("startedAt", D.int),
    durationMs: D.field("durationMs", D.int),
  }),
);

function withoutUnfoundedTiming(attempt: ExerciseAttempt): ExerciseAttempt {
  return attempt.notes === 0 ? { ...attempt, timing: undefined } : attempt;
}

function patternResultsDecoder(): D.Decoder<PatternResult[]> {
  return D.andThen(
    (present) =>
      present === undefined
        ? D.succeed<PatternResult[]>([])
        : D.field("patternResults", D.list(patternResultDecoder)),
    D.maybe(D.field("patternResults", D.value)),
  );
}

function encodePatternResult(result: PatternResult): Json {
  return {
    patternId: result.patternId,
    correct: result.correct,
    total: result.total,
  };
}

const patternResultDecoder: D.Decoder<PatternResult> = D.combine<PatternResult>(
  {
    patternId: D.field("patternId", D.string),
    correct: D.field("correct", D.int),
    total: D.field("total", D.int),
  },
);

function kindToString(kind: Kind): string {
  switch (kind) {
    case "Daily":
      return "daily";
    case "Extra":
      return "extra";
    case "Stretch":
      return "stretch";
    case "Repeat":
      return "repeat";
    case "Placement":
      return "placement";
    case "LevelCheck":
      return "levelCheck";
  }
}

function kindDecoder(): D.Decoder<Kind> {
  return D.andThen((value: string) => {
    switch (value) {
      case "daily":
        return D.succeed<Kind>("Daily");
      case "extra":
        return D.succeed<Kind>("Extra");
      case "stretch":
        return D.succeed<Kind>("Stretch");
      case "repeat":
        return D.succeed<Kind>("Repeat");
      case "placement":
        return D.succeed<Kind>("Placement");
      case "levelCheck":
        return D.succeed<Kind>("LevelCheck");
      default:
        return D.fail<Kind>(`Unknown kind: ${value}`);
    }
  }, D.string);
}
