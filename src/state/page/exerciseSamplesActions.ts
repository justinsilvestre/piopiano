import { ActionType } from "#state/app/actionType.ts";

/** The actions of the development-only page of example exercises. */
export const exerciseSamplesActions = {
  exerciseSamplesLevelChosen: (level: number) =>
    ({ type: ActionType.EXERCISE_SAMPLES_LEVEL_CHOSEN, level }) as const,
  exerciseSamplesShufflePressed: () =>
    ({ type: ActionType.EXERCISE_SAMPLES_SHUFFLE_PRESSED }) as const,
};

export type ExerciseSamplesAction = ReturnType<
  (typeof exerciseSamplesActions)[keyof typeof exerciseSamplesActions]
>;

export const isExerciseSamplesAction = (action: {
  type: string;
}): action is ExerciseSamplesAction =>
  action.type.startsWith("exerciseSamples/");
