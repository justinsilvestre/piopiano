module SightReading.ExerciseIndex exposing (Entry, ExerciseIndex, Shipped, atLevel, empty, fromPieces, shippedDecoder, union)

{-| The candidate excerpts that exercises are chosen from, by the level they fit.
Each entry holds the patterns it contains once fitted to its level as a `PatternSet`,
so that the entries of a level with a given pattern are found by a test of one bit.
-}

import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import SightReading.Exercise exposing (Adaptation)
import SightReading.Level as Level
import SightReading.PatternSet exposing (PatternSet)
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)


{-| The entries of each level, by level.
-}
type ExerciseIndex
    = ExerciseIndex (Dict Int (List Entry))


{-| An excerpt fitted to one level: its piece, its measures, the tempo written at its start, the adaptations that fit it, and the patterns it then contains.
`isAlternative` marks a further way of fitting the excerpt, such as a transposition into a key the level adds, after the preferred one.
-}
type alias Entry =
    { pieceId : String
    , firstMeasure : Int
    , lastMeasure : Int
    , tempoBpm : Int
    , adaptations : List Adaptation
    , patterns : PatternSet
    , isAlternative : Bool
    }


empty : ExerciseIndex
empty =
    ExerciseIndex Dict.empty


fromPieces : List PieceIndex -> ExerciseIndex
fromPieces pieces =
    List.range 1 Level.count
        |> List.map (\level -> ( level, List.concatMap (entriesAt level) pieces ))
        |> Dict.fromList
        |> ExerciseIndex


entriesAt : Int -> PieceIndex -> List Entry
entriesAt level pieceIndex =
    List.concatMap
        (\excerpt ->
            List.filter (\fit -> fit.level == level) excerpt.fits
                |> List.indexedMap
                    (\position fit ->
                        { pieceId = pieceIndex.pieceId
                        , firstMeasure = excerpt.firstMeasure
                        , lastMeasure = excerpt.lastMeasure
                        , tempoBpm = excerpt.tempoBpm
                        , adaptations = fit.adaptations
                        , patterns = fit.patterns
                        , isAlternative = position > 0
                        }
                    )
        )
        pieceIndex.excerpts


{-| The entries of both indexes, those of the first before those of the second. Joining takes time in proportion to the size of the first.
-}
union : ExerciseIndex -> ExerciseIndex -> ExerciseIndex
union (ExerciseIndex first) (ExerciseIndex second) =
    Dict.merge Dict.insert (\level firsts seconds -> Dict.insert level (firsts ++ seconds)) Dict.insert first second Dict.empty
        |> ExerciseIndex


{-| The entries that fit a level.
-}
atLevel : Int -> ExerciseIndex -> List Entry
atLevel level (ExerciseIndex byLevel) =
    Dict.get level byLevel |> Maybe.withDefault []



-- THE BUILT-IN PIECES' INDEX


{-| The index of the built-in pieces as shipped, with the version of the analyser that made it.
-}
type alias Shipped =
    { analyserVersion : Int
    , index : ExerciseIndex
    }


{-| Reads `{ analyserVersion, pieces }`, where each piece is a pair of its id and its excerpts as `PieceIndex` writes them.
-}
shippedDecoder : Decoder Shipped
shippedDecoder =
    Decode.field "analyserVersion" Decode.int
        |> Decode.andThen
            (\analyserVersion ->
                Decode.field "pieces" (Decode.list (shippedPieceDecoder analyserVersion))
                    |> Decode.map (\pieces -> { analyserVersion = analyserVersion, index = fromPieces pieces })
            )


shippedPieceDecoder : Int -> Decoder PieceIndex
shippedPieceDecoder analyserVersion =
    Decode.map2 (\pieceId excerpts -> { pieceId = pieceId, analyserVersion = analyserVersion, grade = Nothing, excerpts = excerpts })
        (Decode.index 0 Decode.string)
        (Decode.index 1 (Decode.list PieceIndex.excerptDecoder))
