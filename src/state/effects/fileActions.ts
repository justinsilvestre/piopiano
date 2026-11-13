import { ActionType } from "#state/app/actionType.ts";
import type { PickedScore } from "#state/effects/fileEffects.ts";
import type { Declared } from "#state/library/declared.ts";

export const fileActions = {
  scoresPicked: (scores: readonly PickedScore[]) =>
    ({ type: ActionType.SCORES_PICKED, scores }) as const,
  fileRejected: (rejection: Readonly<{ name: string; reason: string }>) =>
    ({ type: ActionType.FILE_REJECTED, ...rejection }) as const,
  bundlePicked: (text: string) =>
    ({ type: ActionType.BUNDLE_PICKED, text }) as const,
  declarationsRead: (pieceId: string, declared: Declared) =>
    ({ type: ActionType.DECLARATIONS_READ, pieceId, declared }) as const,
};

export type FileAction = ReturnType<
  (typeof fileActions)[keyof typeof fileActions]
>;
