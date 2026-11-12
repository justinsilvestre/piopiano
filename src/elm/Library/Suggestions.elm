module Library.Suggestions exposing (Lookups, suggest)

{-| The pieces Home suggests: pieces the user has not practiced, at a grade and the grade below it.
Pieces opened but not practiced come first, the most recently opened first.
The rest follow in an order that changes from day to day but stays the same through a day.
-}

import Bitwise
import Dict exposing (Dict)
import Library.Piece exposing (Piece)
import Progress.PieceProgress exposing (PieceProgress)
import SightReading.PieceGrade exposing (PieceGrade)
import Time


{-| How many pieces are suggested.
-}
count : Int
count =
    5


{-| The known grades and the progress of pieces by piece id, and today's local day number from `Calendar.dayNumber`.
-}
type alias Lookups =
    { grades : Dict String PieceGrade
    , progress : Dict String PieceProgress
    , day : Int
    }


{-| Suggests pieces at the given grade, from 0 for Initial up, and the grade below it.
-}
suggest : Lookups -> Int -> List Piece -> List Piece
suggest lookups grade pieces =
    let
        candidates =
            List.filter (isCandidate lookups grade) pieces

        ( opened, unopened ) =
            List.partition (\piece -> Time.posixToMillis piece.lastOpenedAt > 0) candidates
    in
    (List.sortBy (\piece -> ( negate (Time.posixToMillis piece.lastOpenedAt), piece.id )) opened
        ++ List.sortBy (\piece -> ( dailyRank lookups.day piece.id, piece.id )) unopened
    )
        |> List.take count


isCandidate : Lookups -> Int -> Piece -> Bool
isCandidate lookups grade piece =
    not (Dict.member piece.id lookups.progress)
        && (case Dict.get piece.id lookups.grades of
                Just pieceGrade ->
                    pieceGrade.grade == grade || pieceGrade.grade == grade - 1

                Nothing ->
                    False
           )


{-| A number that orders pieces the same way all through a day and differently on another day.
-}
dailyRank : Int -> String -> Int
dailyRank day pieceId =
    Bitwise.xor (stringHash pieceId) (stringHash (String.fromInt day))
        |> xorShift
        |> xorShift


{-| A polynomial hash of a string, kept below 2^31 so that every step stays exact in JavaScript numbers.
-}
stringHash : String -> Int
stringHash =
    String.foldl (\char hash -> modBy 2147483647 (hash * 31 + Char.toCode char)) 7


{-| One round of the xorshift generator, which mixes the bits of a 32-bit number.
-}
xorShift : Int -> Int
xorShift number =
    let
        first =
            Bitwise.xor number (Bitwise.shiftLeftBy 13 number)

        second =
            Bitwise.xor first (Bitwise.shiftRightZfBy 17 first)
    in
    Bitwise.xor second (Bitwise.shiftLeftBy 5 second) |> Bitwise.shiftRightZfBy 0
