module SightReading.PieceLevel exposing (PieceLevel(..), decoder, encode, label, ofAnalysis)

{-| How hard a whole piece is to read, in terms of the eight sight-reading levels.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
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


{-| Writes a piece's level as its number, as "beyond" when it is beyond the levels, or as null when it has none.
-}
encode : Maybe PieceLevel -> Encode.Value
encode pieceLevel =
    case pieceLevel of
        Just (AtLevel level) ->
            Encode.int level

        Just BeyondLevels ->
            Encode.string beyond

        Nothing ->
            Encode.null


decoder : Decoder (Maybe PieceLevel)
decoder =
    Decode.oneOf
        [ Decode.map (AtLevel >> Just) Decode.int
        , Decode.string
            |> Decode.andThen
                (\text ->
                    if text == beyond then
                        Decode.succeed (Just BeyondLevels)

                    else
                        Decode.fail ("Unknown piece level: " ++ text)
                )
        , Decode.null Nothing
        ]


beyond : String
beyond =
    "beyond"
