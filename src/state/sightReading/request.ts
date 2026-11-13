/** What the user asked the exercise screen to do when they left the sight-reading home. */

/** `PatternPractice` names a pattern id, `RepeatExercise` an exercise id, and `ViewAttempt` an exercise attempt id. */
export type Request =
  | Readonly<{ kind: "DailySet" }>
  | Readonly<{ kind: "ExtraExercise" }>
  | Readonly<{ kind: "PatternPractice"; value: string }>
  | Readonly<{ kind: "LevelCheck" }>
  | Readonly<{ kind: "Placement" }>
  | Readonly<{ kind: "RepeatExercise"; value: string }>
  | Readonly<{ kind: "ViewAttempt"; value: string }>;

/** Whether the request is answered by choosing new exercises, rather than by showing a stored one. */
export function choosesExercises(request: Request): boolean {
  switch (request.kind) {
    case "RepeatExercise":
    case "ViewAttempt":
      return false;
    default:
      return true;
  }
}
