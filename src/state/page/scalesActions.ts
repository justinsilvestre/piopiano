import { ActionType } from "#state/app/actionType.ts";

/** The actions of the scales home. */
export const scalesActions = {
  scalesLevelChosen: (level: number) =>
    ({ type: ActionType.SCALES_LEVEL_CHOSEN, level }) as const,
};

export type ScalesAction = ReturnType<
  (typeof scalesActions)[keyof typeof scalesActions]
>;

export const isScalesAction = (action: {
  type: string;
}): action is ScalesAction => action.type.startsWith("scales/");
