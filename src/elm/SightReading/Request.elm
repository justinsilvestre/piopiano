module SightReading.Request exposing (Request(..), choosesExercises)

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


{-| Whether the request is answered by choosing new exercises, rather than by showing a stored one.
-}
choosesExercises : Request -> Bool
choosesExercises request =
    case request of
        RepeatExercise _ ->
            False

        ViewAttempt _ ->
            False

        _ ->
            True
