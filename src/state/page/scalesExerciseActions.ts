import { ActionType } from "#state/app/actionType.ts";
import type { Attempt } from "#state/scales/attempt.ts";
import type { Scales } from "#state/scales.ts";
import type { Step } from "#state/score/step.ts";

/** The actions of the scales exercise screen. */
export const scalesExerciseActions = {
  scalesExerciseScoreLoaded: (steps: readonly Step[]) =>
    ({ type: ActionType.SCALES_EXERCISE_SCORE_LOADED, steps }) as const,
  scalesExerciseScoreFailed: () =>
    ({ type: ActionType.SCALES_EXERCISE_SCORE_FAILED }) as const,
  scalesExerciseStartPressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_START_PRESSED }) as const,
  scalesExerciseStopPressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_STOP_PRESSED }) as const,
  scalesExerciseAgainPressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_AGAIN_PRESSED }) as const,
  scalesExerciseOpenItemPressed: (itemId: string) =>
    ({ type: ActionType.SCALES_EXERCISE_OPEN_ITEM_PRESSED, itemId }) as const,
  scalesExerciseNextPressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_NEXT_PRESSED }) as const,
  scalesExerciseOnceMorePressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_ONCE_MORE_PRESSED }) as const,
  scalesExerciseDonePressed: () =>
    ({ type: ActionType.SCALES_EXERCISE_DONE_PRESSED }) as const,
  /** Asks the app to record the attempt, giving it an id first. */
  scalesExerciseRecordScaleAttemptRequested: (attempt: Omit<Attempt, "id">) =>
    ({
      type: ActionType.SCALES_EXERCISE_RECORD_SCALE_ATTEMPT_REQUESTED,
      attempt,
    }) as const,
  /** Asks the app to store the scales record. */
  scalesExerciseSaveScalesRequested: (scales: Scales) =>
    ({
      type: ActionType.SCALES_EXERCISE_SAVE_SCALES_REQUESTED,
      scales,
    }) as const,
  /** Asks the app to open the item with its score. */
  scalesExerciseOpenItemRequested: (itemId: string) =>
    ({
      type: ActionType.SCALES_EXERCISE_OPEN_ITEM_REQUESTED,
      itemId,
    }) as const,
  /** Asks the app to leave the screen for the scales home. */
  scalesExerciseFinishedRequested: () =>
    ({ type: ActionType.SCALES_EXERCISE_FINISHED_REQUESTED }) as const,
};

export type ScalesExerciseAction = ReturnType<
  (typeof scalesExerciseActions)[keyof typeof scalesExerciseActions]
>;

export const isScalesExerciseAction = (action: {
  type: string;
}): action is ScalesExerciseAction => action.type.startsWith("scalesExercise/");
