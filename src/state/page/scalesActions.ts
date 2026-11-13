import { ActionType } from "#state/app/actionType.ts";
import type { Scales } from "#state/scales.ts";

/** The actions of the scales home. */
export const scalesActions = {
  scalesLevelChosen: (level: number) =>
    ({ type: ActionType.SCALES_LEVEL_CHOSEN, level }) as const,
  /** Asks the app to store the scales record. */
  scalesSaveScalesRequested: (scales: Scales) =>
    ({ type: ActionType.SCALES_SAVE_SCALES_REQUESTED, scales }) as const,
};

export type ScalesAction = ReturnType<
  (typeof scalesActions)[keyof typeof scalesActions]
>;

export const isScalesAction = (action: {
  type: string;
}): action is ScalesAction => action.type.startsWith("scales/");
