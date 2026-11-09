module SightReading.PieceLevel exposing (PieceLevel(..), decoder, encode, label, ofAnalysis)

{-| How hard a whole piece is to read, in terms of the eight sight-reading levels.
-}

import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.Level as Level exposing (Bounds)
import SightReading.Pattern as Pattern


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
        List.foldl (\candidate highest -> Maybe.map2 max highest (lowestLevel candidate)) (Just 1) analysis.candidates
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


{-| The lowest level that covers a candidate as written, or nothing when no level does.

Every level allows what the levels below it allow, so this is the highest of the lowest levels that allow each of the candidate's patterns and measurements.
It is worked out from tables built once, since a library may hold thousands of candidates.

-}
lowestLevel : Candidate -> Maybe Int
lowestLevel candidate =
    let
        fit =
            Analysis.fit candidate
    in
    List.foldl (Maybe.map2 max)
        (Just 1)
        (firstAllowing (\bounds -> List.member fit.timeSignature bounds.timeSignatures)
            :: firstAllowing (\bounds -> List.member ( fit.fifths, Maybe.withDefault Major fit.mode ) bounds.keys)
            :: firstAllowing (\bounds -> fit.maxNotesPerHand <= bounds.maxNotesPerHand)
            :: List.map (\id -> Dict.get id patternLevels) candidate.patternIds
        )


firstAllowing : (Bounds -> Bool) -> Maybe Int
firstAllowing allows =
    List.Extra.find (Tuple.second >> allows) boundsByLevel |> Maybe.map Tuple.first


boundsByLevel : List ( Int, Bounds )
boundsByLevel =
    List.map (\level -> ( level, Level.bounds level )) (List.range 1 Level.count)


patternLevels : Dict String Int
patternLevels =
    Dict.fromList (List.map (\pattern -> ( pattern.id, pattern.level )) Pattern.catalog)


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
