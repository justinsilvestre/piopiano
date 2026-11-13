/** The export file format: the user's whole library and progress in one JSON document. */
import { z } from "zod";
import { values } from "#core/dict.ts";
import type { Json } from "#core/json.ts";
import { missingAsUndefined, nullable } from "#core/schema.ts";
import type { Posix } from "#core/time.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as SightReading from "#state/sightReading.ts";

const formatVersion = 4;

/** `pieces` holds only the pieces the user added; `builtInChoices` holds what the user chose for built-in pieces. */
export type Data = Readonly<{
  pieces: readonly Piece.Piece[];
  builtInChoices: readonly BuiltIn.Choice[];
  sections: readonly Section.Section[];
  attempts: readonly Attempt.Attempt[];
  exercises: readonly Exercise.Exercise[];
  exerciseAttempts: readonly ExerciseAttempt.ExerciseAttempt[];
  scaleAttempts: readonly ScaleAttempt.Attempt[];
  sightReading: SightReading.SightReading | undefined;
  scales: Scales.Scales | undefined;
  settings: Settings.Settings;
}>;

export type Bundle = Readonly<{
  exportedAt: Posix;
  data: Data;
}>;

/**
 * Combines imported data into existing data. Pieces and sections with the same id are
 * replaced when the imported copy is newer, and so are the choices for built-in pieces; attempts, exercises, exercise attempts, and scale attempts are sets by id, keeping the newer copy.
 * Of the sight-reading records, and of the scales records, the one with the later level date wins, and the imported settings win.
 */
export function merge(incoming: Data, existing: Data): Data {
  return {
    pieces: Piece.sortByRecency(
      mergeById(
        (piece) => piece.lastOpenedAt,
        incoming.pieces,
        existing.pieces,
      ),
    ),
    builtInChoices: mergeById(
      (choice) => choice.lastOpenedAt,
      incoming.builtInChoices,
      existing.builtInChoices,
    ),
    sections: mergeById(
      (section) => section.updatedAt,
      incoming.sections,
      existing.sections,
    ),
    attempts: mergeById(
      (attempt) => attempt.startedAt,
      incoming.attempts,
      existing.attempts,
    ),
    exercises: mergeById(
      (exercise) => exercise.createdAt,
      incoming.exercises,
      existing.exercises,
    ),
    exerciseAttempts: mergeById(
      (attempt) => attempt.startedAt,
      incoming.exerciseAttempts,
      existing.exerciseAttempts,
    ),
    scaleAttempts: mergeById(
      (attempt) => attempt.startedAt,
      incoming.scaleAttempts,
      existing.scaleAttempts,
    ),
    sightReading: laterLevel(incoming.sightReading, existing.sightReading),
    scales: laterLevel(incoming.scales, existing.scales),
    settings: incoming.settings,
  };
}

function laterLevel<T extends Readonly<{ levelSetAt: Posix }>>(
  incoming: T | undefined,
  existing: T | undefined,
): T | undefined {
  if (incoming !== undefined && existing !== undefined)
    return incoming.levelSetAt > existing.levelSetAt ? incoming : existing;
  return incoming !== undefined ? incoming : existing;
}

function mergeById<T extends Readonly<{ id: string }>>(
  stamp: (record: T) => Posix,
  incoming: readonly T[],
  existing: readonly T[],
): T[] {
  const merged = new Map<string, T>();
  const add = (record: T) => {
    const current = merged.get(record.id);
    merged.set(
      record.id,
      current !== undefined && stamp(record) < stamp(current)
        ? current
        : record,
    );
  };
  for (const record of existing) add(record);
  for (const record of incoming) add(record);
  return values(merged);
}

export function encode(bundle: Bundle): Json {
  return {
    formatVersion,
    exportedAt: bundle.exportedAt,
    pieces: bundle.data.pieces.map(Piece.encode),
    builtInChoices: bundle.data.builtInChoices.map(BuiltIn.encodeChoice),
    sections: bundle.data.sections.map(Section.encode),
    attempts: bundle.data.attempts.map(Attempt.encode),
    exercises: bundle.data.exercises.map(Exercise.encode),
    exerciseAttempts: bundle.data.exerciseAttempts.map(ExerciseAttempt.encode),
    scaleAttempts: bundle.data.scaleAttempts.map(ScaleAttempt.encode),
    sightReading:
      bundle.data.sightReading === undefined
        ? null
        : SightReading.encode(bundle.data.sightReading),
    scales:
      bundle.data.scales === undefined
        ? null
        : Scales.encode(bundle.data.scales),
    settings: Settings.encode(bundle.data.settings),
  };
}

/** Reads the format version first, then the rest of the bundle as a bundle of that version holds it. */
export const schema = z
  .looseObject({
    formatVersion: z.int().max(formatVersion, {
      error: (issue) =>
        `This bundle was made by a newer version of the app (format ${String(issue.input)}).`,
    }),
  })
  .transform((input, context): Bundle => {
    const result = bundleSchema(input.formatVersion).safeParse(input);
    if (result.success) return result.data;
    for (const { message, path } of result.error.issues)
      context.addIssue({ code: "custom", message, path });
    return z.NEVER;
  });

/** A bundle keeps its data beside the time it was exported. */
function bundleSchema(version: number) {
  return dataSchema(version)
    .extend({ exportedAt: z.int() })
    .transform(({ exportedAt, ...data }): Bundle => ({ exportedAt, data }));
}

function dataSchema(version: number) {
  return z.object({
    pieces: z.array(Piece.schema),
    builtInChoices: since(3, version, z.array(BuiltIn.choiceSchema), []),
    sections: z.array(Section.schema),
    attempts: z.array(Attempt.schema),
    exercises: since(2, version, z.array(Exercise.schema), []),
    exerciseAttempts: since(2, version, z.array(ExerciseAttempt.schema), []),
    scaleAttempts: since(4, version, z.array(ScaleAttempt.schema), []),
    sightReading: since(2, version, nullable(SightReading.schema), undefined),
    scales: since(4, version, nullable(Scales.schema), undefined),
    settings: Settings.schema,
  });
}

/** Reads a field that bundles have had since the given format version, giving the fallback for older bundles without looking at the field. */
function since<T>(
  firstVersion: number,
  version: number,
  valueSchema: z.ZodType<T>,
  fallback: T,
): z.ZodType<T> {
  return version < firstVersion
    ? missingAsUndefined(z.unknown()).transform(() => fallback)
    : valueSchema;
}
