export const scalesExerciseActionTypes = {
  SCALES_EXERCISE_SCORE_LOADED: "scalesExercise/scoreLoaded",
  SCALES_EXERCISE_SCORE_FAILED: "scalesExercise/scoreFailed",
  SCALES_EXERCISE_START_PRESSED: "scalesExercise/startPressed",
  SCALES_EXERCISE_STOP_PRESSED: "scalesExercise/stopPressed",
  SCALES_EXERCISE_AGAIN_PRESSED: "scalesExercise/againPressed",
  SCALES_EXERCISE_OPEN_ITEM_PRESSED: "scalesExercise/openItemPressed",
  SCALES_EXERCISE_NEXT_PRESSED: "scalesExercise/nextPressed",
  SCALES_EXERCISE_ONCE_MORE_PRESSED: "scalesExercise/onceMorePressed",
  SCALES_EXERCISE_DONE_PRESSED: "scalesExercise/donePressed",
  SCALES_EXERCISE_RECORD_SCALE_ATTEMPT_REQUESTED:
    "scalesExercise/recordScaleAttemptRequested",
  SCALES_EXERCISE_SAVE_SCALES_REQUESTED: "scalesExercise/saveScalesRequested",
  SCALES_EXERCISE_OPEN_ITEM_REQUESTED: "scalesExercise/openItemRequested",
  SCALES_EXERCISE_FINISHED_REQUESTED: "scalesExercise/finishedRequested",
} as const;
