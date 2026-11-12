module Progress.Score exposing (Medal(..), Score, best, goldThreshold, isHigher, learned, medal, medalLabel, nextMedal, ofAttempt, percentLabel, shown, totalDurationMs)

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


{-| The best Learn score with the given hands, counting Perform runs too, since performing a passage shows its notes are learned.
-}
learned : Hands -> List Attempt -> Maybe Score
learned hands attempts =
    case ( best LearnMode hands attempts, best PerformMode hands attempts ) of
        ( Just learnt, Just performed ) ->
            if isHigher performed learnt then
                Just performed

            else
                Just learnt

        ( learnt, Nothing ) ->
            learnt

        ( Nothing, performed ) ->
            performed


{-| The scores worth showing with the given hands: the Perform score, and the Learn score only when it is higher, since a Perform score already vouches for the notes.
-}
shown : Hands -> List Attempt -> { learn : Maybe Score, perform : Maybe Score }
shown hands attempts =
    let
        performed =
            best PerformMode hands attempts
    in
    { learn =
        best LearnMode hands attempts
            |> Maybe.andThen
                (\learnt ->
                    case performed of
                        Just score ->
                            if isHigher learnt score then
                                Just learnt

                            else
                                Nothing

                        Nothing ->
                            Just learnt
                )
    , perform = performed
    }


{-| Whether one score beats another: a higher percentage, or a perfect run beside an equal one that is not.
-}
isHigher : Score -> Score -> Bool
isHigher score other =
    score.percent > other.percent || (score.percent == other.percent && score.perfect && not other.perfect)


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
