module Progress.PieceProgress exposing (Best, PieceProgress, byPiece)

{-| What a piece's attempts say about it as a whole, worked out from the attempts rather than stored.
-}

import Dict exposing (Dict)
import Progress.Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score exposing (Score)
import Score.Hand exposing (Hands(..))
import Time


{-| `scores` are the scores worth showing for runs over the whole piece with both hands, as `Progress.Score.shown` gives them.
`best` is the higher of the two modes' best scores over the whole piece.
`practiceMs` adds up the time of every attempt on any of the piece's sections.
-}
type alias PieceProgress =
    { lastPracticedAt : Time.Posix
    , scores : { learn : Maybe Score, perform : Maybe Score }
    , best : Maybe Best
    , practiceMs : Int
    }


{-| A best score, its mode, and when it was first reached. Perform wins when the two modes are equal, since it is the harder achievement.
-}
type alias Best =
    { mode : Mode
    , score : Score
    , reachedAt : Time.Posix
    }


{-| The progress of every piece with at least one attempt, by piece id.
-}
byPiece : List Attempt -> Dict String PieceProgress
byPiece attempts =
    attempts
        |> List.foldl (\attempt groups -> Dict.update attempt.pieceId (Maybe.withDefault [] >> (::) attempt >> Just) groups) Dict.empty
        |> Dict.map ofPiece


ofPiece : String -> List Attempt -> PieceProgress
ofPiece pieceId attempts =
    let
        wholePiece =
            List.filter (\attempt -> attempt.sectionId == pieceId && attempt.hands == Both) attempts
    in
    { lastPracticedAt = attempts |> List.map (.startedAt >> Time.posixToMillis) |> List.maximum |> Maybe.withDefault 0 |> Time.millisToPosix
    , scores = Score.shown Both wholePiece
    , best = best wholePiece
    , practiceMs = Score.totalDurationMs attempts
    }


best : List Attempt -> Maybe Best
best wholePiece =
    case ( Score.best LearnMode Both wholePiece, Score.best PerformMode Both wholePiece ) of
        ( Just learnt, Just performed ) ->
            if Score.isHigher learnt performed then
                bestOf LearnMode learnt wholePiece

            else
                bestOf PerformMode performed wholePiece

        ( Just learnt, Nothing ) ->
            bestOf LearnMode learnt wholePiece

        ( Nothing, Just performed ) ->
            bestOf PerformMode performed wholePiece

        ( Nothing, Nothing ) ->
            Nothing


bestOf : Mode -> Score -> List Attempt -> Maybe Best
bestOf mode score wholePiece =
    wholePiece
        |> List.filter (\attempt -> attempt.mode == mode && Score.ofAttempt attempt == score)
        |> List.map (.startedAt >> Time.posixToMillis)
        |> List.minimum
        |> Maybe.map (\millis -> { mode = mode, score = score, reachedAt = Time.millisToPosix millis })
