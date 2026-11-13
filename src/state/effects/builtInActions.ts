import { ActionType } from "#state/app/actionType.ts";
import type { ShippedGrades } from "#state/effects/builtInEffects.ts";
import type * as BuiltIn from "#state/library/builtIn.ts";
import type { Collection } from "#state/library/collection.ts";
import type * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";

export const builtInActions = {
  builtInsListed: (
    entries: readonly BuiltIn.Entry[],
    collections: readonly Collection[],
    grades: ShippedGrades | undefined,
  ) =>
    ({
      type: ActionType.BUILT_INS_LISTED,
      entries,
      collections,
      grades,
    }) as const,
  builtInsListFailed: (reason: string) =>
    ({ type: ActionType.BUILT_INS_LIST_FAILED, reason }) as const,
  builtInIndexRead: (index: ExerciseIndex.Shipped) =>
    ({ type: ActionType.BUILT_IN_INDEX_READ, index }) as const,
  builtInIndexFailed: () =>
    ({ type: ActionType.BUILT_IN_INDEX_FAILED }) as const,
  builtInLoaded: (pieceId: string, musicXml: string) =>
    ({ type: ActionType.BUILT_IN_LOADED, pieceId, musicXml }) as const,
  builtInLoadFailed: (pieceId: string, reason: string) =>
    ({ type: ActionType.BUILT_IN_LOAD_FAILED, pieceId, reason }) as const,
};

export type BuiltInAction = ReturnType<
  (typeof builtInActions)[keyof typeof builtInActions]
>;
