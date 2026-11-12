module Progress.AttemptFixtures exposing (atDay, learn, onSection, perform)

{-| Builders for piece attempts in tests. Every attempt starts as a run over the whole piece with both hands, at time 0.
-}

import Progress.Attempt exposing (Attempt, Mode(..))
import Score.Hand exposing (Hands(..))
import Time


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


{-| A Learn run over the whole piece with the given accuracy.
-}
learn : String -> Float -> Attempt
learn pieceId accuracy =
    { id = "a"
    , pieceId = pieceId
    , sectionId = pieceId
    , mode = LearnMode
    , hands = Both
    , tempoPercent = 100
    , accuracy = accuracy
    , timing = Nothing
    , wrongNotes = 1
    , stepsPlayed = 10
    , startedAt = Time.millisToPosix 0
    , durationMs = 1000
    }


{-| A Perform run over the whole piece at full speed, all in time, that scores the given accuracy.
-}
perform : String -> Float -> Attempt
perform pieceId accuracy =
    let
        run =
            learn pieceId accuracy
    in
    { run | mode = PerformMode, timing = Just 1 }


{-| Starts the attempt at noon UTC on the given day, counted from 1 January 1970.
-}
atDay : Int -> Attempt -> Attempt
atDay day attempt =
    { attempt | startedAt = Time.millisToPosix (day * dayMillis + dayMillis // 2) }


onSection : String -> Attempt -> Attempt
onSection sectionId attempt =
    { attempt | sectionId = sectionId }
