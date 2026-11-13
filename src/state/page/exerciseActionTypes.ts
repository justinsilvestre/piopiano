export const exerciseActionTypes = {
  EXERCISE_SCORE_LOADED: "exercise/scoreLoaded",
  EXERCISE_SCORE_FAILED: "exercise/scoreFailed",
  EXERCISE_INTRODUCTION_DONE: "exercise/introductionDone",
  EXERCISE_START_PRESSED: "exercise/startPressed",
  EXERCISE_COUNTDOWN_TOGGLED: "exercise/countdownToggled",
  EXERCISE_STOP_PRESSED: "exercise/stopPressed",
  EXERCISE_NEXT_PRESSED: "exercise/nextPressed",
  EXERCISE_AGAIN_PRESSED: "exercise/againPressed",
  EXERCISE_OPEN_PIECE_PRESSED: "exercise/openPiecePressed",
  EXERCISE_RETRY_PRESSED: "exercise/retryPressed",
  EXERCISE_DONE_PRESSED: "exercise/donePressed",
  EXERCISE_RECORD_EXERCISE_REQUESTED: "exercise/recordExerciseRequested",
  EXERCISE_RECORD_EXERCISE_ATTEMPT_REQUESTED:
    "exercise/recordExerciseAttemptRequested",
  EXERCISE_SAVE_SIGHT_READING_REQUESTED: "exercise/saveSightReadingRequested",
  EXERCISE_OPEN_PIECE_REQUESTED: "exercise/openPieceRequested",
  EXERCISE_FINISHED_REQUESTED: "exercise/finishedRequested",
} as const;
