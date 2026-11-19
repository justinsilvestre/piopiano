/**
 * One recorded performance of a sight-reading exercise.
 * Standing, streaks, and today's set are derived from these records.
 * `timing` is `undefined` when no note was played correctly, since there is then nothing to time.
 */
import { z } from "zod";
import type { Json } from "#core/json.ts";
import { float, lookup, maybe } from "#core/schema.ts";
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

/**
 * How many of a pattern's notes were played correctly.
 * For a key, `signatureNotes` counts those among them that its key signature alters, such as the F sharps in G major, which weigh as much as all the others.
 * It is `undefined` for other patterns and for keys that need no such note.
 */
export type PatternResult = Readonly<{
  patternId: string;
  correct: number;
  total: number;
  signatureNotes: NoteCount | undefined;
}>;

export type NoteCount = Readonly<{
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

const patternResultSchema = z.object({
  patternId: z.string(),
  correct: z.int(),
  total: z.int(),
  signatureNotes: maybe(z.object({ correct: z.int(), total: z.int() })),
}) satisfies z.ZodType<PatternResult>;

/**
 * Records without pattern results decode with an empty list.
 * Older records scored timing as 1 when no note was played correctly; these decode without timing.
 */
export const schema = z
  .object({
    id: z.string(),
    exerciseId: z.string(),
    kind: lookup({
      daily: "Daily",
      extra: "Extra",
      stretch: "Stretch",
      repeat: "Repeat",
      placement: "Placement",
      levelCheck: "LevelCheck",
    }),
    notes: float,
    timing: maybe(float),
    flow: float,
    patternResults: z.array(patternResultSchema).default([]),
    tempoBpm: z.int(),
    startedAt: z.int(),
    durationMs: z.int(),
  })
  .transform(withoutUnfoundedTiming) satisfies z.ZodType<ExerciseAttempt>;

function withoutUnfoundedTiming(attempt: ExerciseAttempt): ExerciseAttempt {
  return attempt.notes === 0 ? { ...attempt, timing: undefined } : attempt;
}

function encodePatternResult(result: PatternResult): Json {
  return {
    patternId: result.patternId,
    correct: result.correct,
    total: result.total,
    ...(result.signatureNotes === undefined
      ? {}
      : { signatureNotes: { ...result.signatureNotes } }),
  };
}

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
