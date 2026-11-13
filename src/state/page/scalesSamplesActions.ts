import { ActionType } from "#state/app/actionType.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the development-only page of every scale and arpeggio of a level. */
export const scalesSamplesActions = {
  scalesSamplesLevelChosen: (level: number) =>
    ({ type: ActionType.SCALES_SAMPLES_LEVEL_CHOSEN, level }) as const,
  scalesSamplesScoreLoaded: (itemId: string, steps: readonly Step[]) =>
    ({ type: ActionType.SCALES_SAMPLES_SCORE_LOADED, itemId, steps }) as const,
  scalesSamplesScoreFailed: (itemId: string, message: string) =>
    ({
      type: ActionType.SCALES_SAMPLES_SCORE_FAILED,
      itemId,
      message,
    }) as const,
};

export type ScalesSamplesAction = ReturnType<
  (typeof scalesSamplesActions)[keyof typeof scalesSamplesActions]
>;

export const isScalesSamplesAction = (action: {
  type: string;
}): action is ScalesSamplesAction => action.type.startsWith("scalesSamples/");
