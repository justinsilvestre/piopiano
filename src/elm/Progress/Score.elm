module Progress.Score exposing (Medal(..), Score, best, goldThreshold, medal, medalLabel, nextMedal, ofAttempt, percentLabel, totalDurationMs)

{-| Scores and medals for a section's or piece's attempts.

A score is a share from 0 to 1. Learn and Perform are scored separately.
A medal marks a score threshold, except Perfect, which needs a run with no mistakes at all.

-}

import Progress.Attempt exposing (Attempt, Mode(..))
import Score.Hand exposing (Hands)


type Medal
    = Bronze
    | Silver
    | Gold
    | Perfect


type alias Score =
    { percent : Float
    , perfect : Bool
    }


goldThreshold : Float
goldThreshold =
    0.95


{-| A Learn run scores its accuracy. A Perform run scores its accuracy times its share of notes in time, times its tempo up to full speed.
-}
ofAttempt : Attempt -> Score
ofAttempt attempt =
    let
        clean =
            attempt.wrongNotes == 0 && attempt.accuracy >= 1
    in
    case attempt.mode of
        LearnMode ->
            { percent = attempt.accuracy, perfect = clean }

        PerformMode ->
            { percent = attempt.accuracy * Maybe.withDefault 0 attempt.timing * min 1 (toFloat attempt.tempoPercent / 100)
            , perfect = clean && attempt.timing == Just 1 && attempt.tempoPercent >= 100
            }


{-| The best score ever earned in a mode with the given hands.
-}
best : Mode -> Hands -> List Attempt -> Maybe Score
best mode hands attempts =
    List.filter (\attempt -> attempt.mode == mode && attempt.hands == hands) attempts
        |> List.map ofAttempt
        |> List.sortBy (\score -> ( score.percent, perfectRank score ))
        |> List.reverse
        |> List.head


perfectRank : Score -> Int
perfectRank score =
    if score.perfect then
        1

    else
        0


medal : Score -> Maybe Medal
medal score =
    if score.perfect then
        Just Perfect

    else if score.percent >= goldThreshold then
        Just Gold

    else if score.percent >= 0.85 then
        Just Silver

    else if score.percent >= 0.7 then
        Just Bronze

    else
        Nothing


{-| The next medal up from a score, with the score it needs.
-}
nextMedal : Maybe Score -> Maybe ( Medal, Float )
nextMedal score =
    case Maybe.andThen medal score of
        Nothing ->
            Just ( Bronze, 0.7 )

        Just Bronze ->
            Just ( Silver, 0.85 )

        Just Silver ->
            Just ( Gold, goldThreshold )

        Just Gold ->
            Just ( Perfect, 1 )

        Just Perfect ->
            Nothing


medalLabel : Medal -> String
medalLabel value =
    case value of
        Bronze ->
            "Bronze"

        Silver ->
            "Silver"

        Gold ->
            "Gold"

        Perfect ->
            "Perfect"


{-| Rounds down, so that only a perfect run shows 100%.
-}
percentLabel : Float -> String
percentLabel percent =
    String.fromInt (floor (percent * 100 + 1.0e-9)) ++ "%"


totalDurationMs : List Attempt -> Int
totalDurationMs =
    List.map .durationMs >> List.sum
