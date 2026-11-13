import { ActionType } from "#state/app/actionType.ts";
import type { StorageContents } from "#state/effects/storageEffects.ts";

export const storageActions = {
  storageLoaded: (contents: StorageContents) =>
    ({ type: ActionType.STORAGE_LOADED, ...contents }) as const,
  storageFailed: (reason: string) =>
    ({ type: ActionType.STORAGE_FAILED, reason }) as const,
};

export type StorageAction = ReturnType<
  (typeof storageActions)[keyof typeof storageActions]
>;
