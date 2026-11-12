module Progress.GradeEstimate exposing (Signal(..), estimate)

{-| The grade the user plays at, worked out from what they have done, for suggesting pieces.
Grades are 0 for Initial and 1 to 8 for Grades 1 to 8.
-}

import Dict exposing (Dict)
import Progress.Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score exposing (Medal(..))
import Score.Hand exposing (Hands(..))
import Set
import SightReading.PieceGrade exposing (PieceGrade)
import Time


recentDays : Int
recentDays =
    60


{-| What the estimate is based on.
-}
type Signal
    = FromPieces
    | FromScalesLevel
    | NoSignal


{-| Takes the current time, the known grades of pieces by piece id, the scales level if one is chosen, and the piece attempts.
The estimate is the highest grade among pieces performed whole with both hands to Silver or better in the last 60 days.
Without such a piece, it is the scales level, and without that, Initial.
-}
estimate : Time.Posix -> Dict String PieceGrade -> Maybe Int -> List Attempt -> { grade : Int, signal : Signal }
estimate now pieceGrades scalesLevel attempts =
    case ( performedGrade now pieceGrades attempts, scalesLevel ) of
        ( Just grade, _ ) ->
            { grade = grade, signal = FromPieces }

        ( Nothing, Just level ) ->
            { grade = level, signal = FromScalesLevel }

        ( Nothing, Nothing ) ->
            { grade = 0, signal = NoSignal }


performedGrade : Time.Posix -> Dict String PieceGrade -> List Attempt -> Maybe Int
performedGrade now pieceGrades attempts =
    let
        since =
            Time.posixToMillis now - recentDays * 24 * 60 * 60 * 1000
    in
    attempts
        |> List.filter (\attempt -> Time.posixToMillis attempt.startedAt >= since && isWellPerformedWhole attempt)
        |> List.map .pieceId
        |> Set.fromList
        |> Set.toList
        |> List.filterMap (\pieceId -> Dict.get pieceId pieceGrades |> Maybe.map .grade)
        |> List.maximum


isWellPerformedWhole : Attempt -> Bool
isWellPerformedWhole attempt =
    attempt.mode
        == PerformMode
        && attempt.sectionId
        == attempt.pieceId
        && attempt.hands
        == Both
        && List.member (Score.medal (Score.ofAttempt attempt)) [ Just Silver, Just Gold, Just Perfect ]
