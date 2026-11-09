module SightReading.PieceLevel exposing (PieceLevel(..), label, ofAnalysis)

{-| How hard a whole piece is to read, in terms of the eight sight-reading levels.
-}

import List.Extra
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.Level as Level


type PieceLevel
    = AtLevel Int
    | BeyondLevels


{-| The lowest level whose patterns, keys, time signatures, and chord sizes cover every candidate of the piece as written,
or nothing when the analysis found no candidates.
-}
ofAnalysis : Analysis -> Maybe PieceLevel
ofAnalysis analysis =
    if List.isEmpty analysis.candidates then
        Nothing

    else
        List.range 1 Level.count
            |> List.Extra.find (\level -> List.all (isCoveredAt level) analysis.candidates)
            |> Maybe.map AtLevel
            |> Maybe.withDefault BeyondLevels
            |> Just


label : PieceLevel -> String
label pieceLevel =
    case pieceLevel of
        AtLevel level ->
            "Level " ++ String.fromInt level

        BeyondLevels ->
            "Beyond Level " ++ String.fromInt Level.count


isCoveredAt : Int -> Candidate -> Bool
isCoveredAt level candidate =
    Level.fitsAsWritten level candidate.patternIds (Analysis.fit candidate)
