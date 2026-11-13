import { ActionType } from "#state/app/actionType.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the exercise screen. */
export const exerciseActions = {
  exerciseScoreLoaded: (steps: readonly Step[]) =>
    ({ type: ActionType.EXERCISE_SCORE_LOADED, steps }) as const,
  exerciseScoreFailed: () =>
    ({ type: ActionType.EXERCISE_SCORE_FAILED }) as const,
  exerciseIntroductionDone: () =>
    ({ type: ActionType.EXERCISE_INTRODUCTION_DONE }) as const,
  exerciseStartPressed: () =>
    ({ type: ActionType.EXERCISE_START_PRESSED }) as const,
  exerciseCountdownToggled: () =>
    ({ type: ActionType.EXERCISE_COUNTDOWN_TOGGLED }) as const,
  exerciseStopPressed: () =>
    ({ type: ActionType.EXERCISE_STOP_PRESSED }) as const,
  exerciseNextPressed: () =>
    ({ type: ActionType.EXERCISE_NEXT_PRESSED }) as const,
  exerciseAgainPressed: () =>
    ({ type: ActionType.EXERCISE_AGAIN_PRESSED }) as const,
  exerciseOpenPiecePressed: (pieceId: string) =>
    ({ type: ActionType.EXERCISE_OPEN_PIECE_PRESSED, pieceId }) as const,
  exerciseRetryPressed: () =>
    ({ type: ActionType.EXERCISE_RETRY_PRESSED }) as const,
  exerciseDonePressed: () =>
    ({ type: ActionType.EXERCISE_DONE_PRESSED }) as const,
};

export type ExerciseAction = ReturnType<
  (typeof exerciseActions)[keyof typeof exerciseActions]
>;

export const isExerciseAction = (action: {
  type: string;
}): action is ExerciseAction => action.type.startsWith("exercise/");
