module Progress.Mastery exposing (HandsSummary, Level(..), forHands, label, level, totalDurationMs)

{-| Summaries of a section's or piece's attempts.
-}

import Progress.Attempt exposing (Attempt)
import Score.Hand exposing (Hands(..))
import Time


type Level
    = NotPracticed
    | Learning
    | Competent
    | Mastered


type alias HandsSummary =
    { best : Float
    , lastAt : Time.Posix
    , count : Int
    }


{-| The level is the best accuracy among the three most recent attempts with both hands,
so that an early lucky run does not count as mastery and an old bad one does not count against it.
Attempts must be given most recent first.
-}
level : List Attempt -> Level
level attempts =
    case List.filter (\attempt -> attempt.hands == Both) attempts |> List.take 3 |> List.map .accuracy |> List.maximum of
        Nothing ->
            NotPracticed

        Just best ->
            if best >= 0.95 then
                Mastered

            else if best >= 0.8 then
                Competent

            else
                Learning


label : Level -> String
label value =
    case value of
        NotPracticed ->
            "Not practiced"

        Learning ->
            "Learning"

        Competent ->
            "Competent"

        Mastered ->
            "Mastered"


{-| Best accuracy and most recent date for one choice of hands. Attempts must be most recent first.
-}
forHands : Hands -> List Attempt -> Maybe HandsSummary
forHands hands attempts =
    case List.filter (\attempt -> attempt.hands == hands) attempts of
        [] ->
            Nothing

        (latest :: _) as matching ->
            Just
                { best = List.map .accuracy matching |> List.maximum |> Maybe.withDefault 0
                , lastAt = latest.startedAt
                , count = List.length matching
                }


totalDurationMs : List Attempt -> Int
totalDurationMs =
    List.map .durationMs >> List.sum
