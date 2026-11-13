/** Checks the data the bridges read from outside the app: the stored records and the files shipped with the built-in pieces. */
import { z } from "zod";
import type { Result } from "#core/result.ts";
import { maybe, missingAsUndefined, nullable, parse } from "#core/schema.ts";
import type { StorageContents } from "#state/bridge/bridgeActions.ts";
import type { BuiltInListing, StoredRecords } from "#state/bridge/bridges.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Collection from "#state/library/collection.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as SightReading from "#state/sightReading.ts";

/**
 * The grades of the built-in pieces as shipped, by piece id, with the version of the analyser that worked them out.
 * A piece listed with no grade has no candidate excerpts.
 */
export type ShippedGrades = Readonly<{
  analyserVersion: number;
  grades: ReadonlyMap<string, PieceGrade.PieceGrade | undefined>;
}>;

/** The built-in pieces, their collections, and their shipped grades, if those could be read. */
export type BuiltIns = Readonly<{
  entries: readonly BuiltIn.Entry[];
  collections: readonly Collection.Collection[];
  grades: ShippedGrades | undefined;
}>;

export function decodeStoredRecords(
  records: StoredRecords,
): Result<string, StorageContents> {
  return parse(storedRecordsSchema, records);
}

export function decodeBuiltInListing(
  listing: BuiltInListing,
): Result<string, BuiltIns> {
  return parse(builtInListingSchema, listing);
}

export function decodeBuiltInIndex(
  index: unknown,
): Result<string, ExerciseIndex.Shipped> {
  return parse(ExerciseIndex.shippedSchema, index);
}

/** A record kept under a fixed key, which is missing until it is first stored. */
function storedOnce<T>(schema: z.ZodType<T>) {
  return missingAsUndefined(nullable(schema));
}

const storedRecordsSchema = z.object({
  pieces: z.array(Piece.schema),
  builtInChoices: z.array(BuiltIn.choiceSchema),
  sections: z.array(Section.schema),
  attempts: z.array(Attempt.schema),
  exercises: z.array(Exercise.schema),
  exerciseAttempts: z.array(ExerciseAttempt.schema),
  scaleAttempts: z.array(ScaleAttempt.schema),
  analyses: z.array(PieceIndex.schema),
  sightReading: storedOnce(SightReading.schema),
  scales: storedOnce(Scales.schema),
  settings: storedOnce(Settings.schema),
  assistantPassword: storedOnce(z.string()),
}) satisfies z.ZodType<StorageContents>;

const shippedGradesSchema = z.object({
  analyserVersion: z.int(),
  grades: z
    .record(z.string(), PieceGrade.schema)
    .transform((grades) => new Map(Object.entries(grades))),
}) satisfies z.ZodType<ShippedGrades>;

// Shipped grades that cannot be read are left out, so that the built-in pieces are analysed on the device instead.
const builtInListingSchema = z.object({
  entries: BuiltIn.manifestSchema,
  collections: z.array(Collection.schema),
  grades: maybe(shippedGradesSchema),
}) satisfies z.ZodType<BuiltIns>;
