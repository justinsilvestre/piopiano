module SightReading.Preparation exposing (combine, waitingCount)

{-| How far the background analysis of pieces has come, as far as exercises are concerned.
-}

import Dict exposing (Dict)
import SightReading exposing (Sources(..))
import SightReading.Analysis as Analysis exposing (Analysis)


{-| The analyses to draw exercises from, given those shipped with the built-in pieces and those worked out on this device.
A current shipped analysis is used over the device's own, and the device's own is used where none is current.
-}
combine : Dict String Analysis -> Dict String Analysis -> Dict String Analysis
combine shipped onDevice =
    Dict.union (Dict.filter (\_ analysis -> Analysis.isCurrent analysis) shipped) onDevice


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
