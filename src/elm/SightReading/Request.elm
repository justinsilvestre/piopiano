module SightReading.Request exposing (Request(..))

{-| What the user asked the exercise screen to do when they left the sight-reading home.
-}


{-| `PatternPractice` names a pattern id, `RepeatExercise` an exercise id, and `ViewAttempt` an exercise attempt id.
-}
type Request
    = DailySet
    | ExtraExercise
    | PatternPractice String
    | LevelCheck
    | Placement
    | RepeatExercise String
    | ViewAttempt String
