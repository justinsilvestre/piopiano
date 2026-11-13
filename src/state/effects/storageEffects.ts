/** Keeping the user's data on the device. */
import type { Json } from "#core/json.ts";
import type * as Bundle from "#state/bundle.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import type { PieceIndex } from "#state/sightReading/pieceIndex.ts";
import * as SightReading from "#state/sightReading.ts";

/** Each method rejects with the reason when the data cannot be read or written. */
export type StorageEffects = {
  /** Reads everything stored, as it was stored. */
  loadStorage(): Promise<StoredRecords>;
  putRecord(store: Store, record: Json): Promise<void>;
  deleteRecords(store: Store, ids: readonly string[]): Promise<void>;
  /** Removes everything stored. */
  clearStorage(): Promise<void>;
  /** Replaces everything stored at once, so that a failure leaves the previous data in place. */
  replaceAll(records: ReplacedRecords): Promise<void>;
  /** Stores the assistant's password apart from the settings, or removes it. */
  putAssistantPassword(password: string | undefined): Promise<void>;
  /** Calls the listener when storage stops working for a reason of its own, such as another tab holding the database. */
  subscribeToStorageProblems(listener: (reason: string) => void): void;
};

export type Store =
  | "Pieces"
  | "BuiltInChoices"
  | "Sections"
  | "Attempts"
  | "Exercises"
  | "ExerciseAttempts"
  | "ScaleAttempts"
  | "Analyses"
  | "SightReadingStore"
  | "ScalesStore"
  | "SettingsStore";

/** Everything read from storage, before the app has checked it. */
export type StoredRecords = Readonly<{
  pieces: readonly unknown[];
  builtInChoices: readonly unknown[];
  sections: readonly unknown[];
  attempts: readonly unknown[];
  exercises: readonly unknown[];
  exerciseAttempts: readonly unknown[];
  scaleAttempts: readonly unknown[];
  analyses: readonly unknown[];
  sightReading: unknown;
  scales: unknown;
  settings: unknown;
  assistantPassword: unknown;
}>;

/** Everything read from storage when the app starts, once checked. */
export type StorageContents = Readonly<{
  pieces: readonly Piece.Piece[];
  builtInChoices: readonly BuiltIn.Choice[];
  sections: readonly Section.Section[];
  attempts: readonly Attempt.Attempt[];
  exercises: readonly Exercise.Exercise[];
  exerciseAttempts: readonly ExerciseAttempt.ExerciseAttempt[];
  scaleAttempts: readonly ScaleAttempt.Attempt[];
  analyses: readonly PieceIndex[];
  sightReading: SightReading.SightReading | undefined;
  scales: Scales.Scales | undefined;
  settings: Settings.Settings | undefined;
  assistantPassword: string | undefined;
}>;

/** The encoded records that replace everything stored. The analyses are removed, since they can be worked out again. */
export type ReplacedRecords = Readonly<{
  pieces: readonly Json[];
  builtInChoices: readonly Json[];
  sections: readonly Json[];
  attempts: readonly Json[];
  exercises: readonly Json[];
  exerciseAttempts: readonly Json[];
  scaleAttempts: readonly Json[];
  sightReading: Json | undefined;
  scales: Json | undefined;
  settings: Json;
}>;

export type StorageEffect =
  | Readonly<{ type: "loadStorage" }>
  | Readonly<{ type: "putRecord"; store: Store; record: Json }>
  | Readonly<{ type: "deleteRecords"; store: Store; ids: readonly string[] }>
  | Readonly<{ type: "clearStorage" }>
  | Readonly<{ type: "replaceAll"; records: ReplacedRecords }>
  | Readonly<{ type: "putAssistantPassword"; password: string | undefined }>;

export const loadStorage = () =>
  ({ type: "loadStorage" }) as const satisfies StorageEffect;

export const putRecord = (store: Store, record: Json) =>
  ({ type: "putRecord", store, record }) as const satisfies StorageEffect;

export const deleteRecords = (store: Store, ids: readonly string[]) =>
  ({ type: "deleteRecords", store, ids }) as const satisfies StorageEffect;

export const clearStorage = () =>
  ({ type: "clearStorage" }) as const satisfies StorageEffect;

/** Replaces everything in storage in one transaction, so that an import is all or nothing. */
export const replaceAll = (data: Bundle.Data) =>
  ({
    type: "replaceAll",
    records: encodeRecords(data),
  }) as const satisfies StorageEffect;

/** Stores the assistant's password in a record of its own, or removes it. */
export const putAssistantPassword = (password: string | undefined) =>
  ({ type: "putAssistantPassword", password }) as const satisfies StorageEffect;

function encodeRecords(data: Bundle.Data): ReplacedRecords {
  return {
    pieces: data.pieces.map(Piece.encode),
    builtInChoices: data.builtInChoices.map(BuiltIn.encodeChoice),
    sections: data.sections.map(Section.encode),
    attempts: data.attempts.map(Attempt.encode),
    exercises: data.exercises.map(Exercise.encode),
    exerciseAttempts: data.exerciseAttempts.map(ExerciseAttempt.encode),
    scaleAttempts: data.scaleAttempts.map(ScaleAttempt.encode),
    sightReading:
      data.sightReading === undefined
        ? undefined
        : SightReading.encode(data.sightReading),
    scales: data.scales === undefined ? undefined : Scales.encode(data.scales),
    settings: Settings.encode(data.settings),
  };
}
