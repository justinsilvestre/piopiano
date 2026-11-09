module SightReading.Preparation exposing (isAnalysed, waitingCount)

{-| How far the background analysis of pieces has come, as far as exercises are concerned.
-}

import Dict exposing (Dict)
import SightReading exposing (Sources(..))
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)


{-| Whether a piece has a current analysis, given which pieces have one shipped with the app and the analyses worked out on this device.
-}
isAnalysed : (String -> Bool) -> Dict String PieceIndex -> String -> Bool
isAnalysed isShipped onDevice pieceId =
    isShipped pieceId || (Dict.get pieceId onDevice |> Maybe.map PieceIndex.isCurrent |> Maybe.withDefault False)


{-| The number of pieces that exercises could be drawn from but have no current analysis yet.
Built-in pieces are not counted when only the user's own pieces are used.
-}
waitingCount : Sources -> (String -> Bool) -> List { a | id : String, isBuiltIn : Bool } -> Int
waitingCount sources isPieceAnalysed pieces =
    pieces
        |> List.filter (\piece -> sources == OwnAndBuiltIn || not piece.isBuiltIn)
        |> List.filter (\piece -> not (isPieceAnalysed piece.id))
        |> List.length
