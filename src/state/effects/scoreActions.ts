import { ActionType } from "#state/app/actionType.ts";
import type { ExtractedScore } from "#state/effects/scoreEffects.ts";

export const scoreActions = {
  scoreExtracted: (pieceId: string, extracted: ExtractedScore) =>
    ({ type: ActionType.SCORE_EXTRACTED, pieceId, ...extracted }) as const,
  scoreExtractFailed: (pieceId: string) =>
    ({ type: ActionType.SCORE_EXTRACT_FAILED, pieceId }) as const,
  excerptBuilt: (requestId: string, musicXml: string) =>
    ({ type: ActionType.EXCERPT_BUILT, requestId, musicXml }) as const,
  excerptFailed: (requestId: string) =>
    ({ type: ActionType.EXCERPT_FAILED, requestId }) as const,
};

export type ScoreAction = ReturnType<
  (typeof scoreActions)[keyof typeof scoreActions]
>;
