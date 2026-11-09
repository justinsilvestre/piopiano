module SightReading.Preparation exposing (waitingCount)

{-| How far the background analysis of pieces has come, as far as exercises are concerned.
-}

import Dict exposing (Dict)
import SightReading exposing (Sources(..))
import SightReading.Analysis as Analysis exposing (Analysis)


{-| The number of pieces that exercises could be drawn from but have no current analysis yet.
Built-in pieces are not counted when only the user's own pieces are used.
-}
waitingCount : Sources -> Dict String Analysis -> List { a | id : String, isBuiltIn : Bool } -> Int
waitingCount sources analyses pieces =
    pieces
        |> List.filter (\piece -> sources == OwnAndBuiltIn || not piece.isBuiltIn)
        |> List.filter (\piece -> not (isAnalysed analyses piece.id))
        |> List.length


isAnalysed : Dict String Analysis -> String -> Bool
isAnalysed analyses pieceId =
    Dict.get pieceId analyses |> Maybe.map Analysis.isCurrent |> Maybe.withDefault False
