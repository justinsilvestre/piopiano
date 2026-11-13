import { z } from "zod";
import { missingAsUndefined, nullable, parse } from "#core/schema.ts";
import { type AppAction, actions } from "#state/app/appAction.ts";
import type { EffectRunners } from "#state/app/effectRunner.ts";
import type { Effects } from "#state/app/effects.ts";
import { describeError, orUndecodable } from "#state/effects/effectResults.ts";
import type {
  StorageContents,
  StorageEffect,
} from "#state/effects/storageEffects.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as SightReading from "#state/sightReading.ts";

export const storageEffectRunners = {
  loadStorage: (_effect, { effects, dispatch }) => {
    effects.loadStorage().then((records) => {
      const decoded = parse(storedRecordsSchema, records);
      dispatch(orUndecodable(decoded, actions.storageLoaded));
    }, reportFailure(dispatch));
  },
  putRecord: ({ store, record }, { effects, dispatch }) => {
    effects.putRecord(store, record).catch(reportFailure(dispatch));
  },
  deleteRecords: ({ store, ids }, { effects, dispatch }) => {
    effects.deleteRecords(store, ids).catch(reportFailure(dispatch));
  },
  clearStorage: (_effect, { effects, dispatch }) => {
    effects.clearStorage().catch(reportFailure(dispatch));
  },
  replaceAll: ({ records }, { effects, dispatch }) => {
    effects.replaceAll(records).catch(reportFailure(dispatch));
  },
  putAssistantPassword: ({ password }, { effects, dispatch }) => {
    effects.putAssistantPassword(password).catch(reportFailure(dispatch));
  },
} satisfies EffectRunners<StorageEffect>;

/** Reports the problems storage runs into on its own. */
export function reportStorageProblems(
  effects: Effects,
  dispatch: (action: AppAction) => void,
) {
  effects.subscribeToStorageProblems((reason) =>
    dispatch(actions.storageFailed(reason)),
  );
}

function reportFailure(dispatch: (action: AppAction) => void) {
  return (error: unknown) =>
    dispatch(actions.storageFailed(describeError(error)));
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
