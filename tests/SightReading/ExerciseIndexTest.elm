module SightReading.ExerciseIndexTest exposing (suite)

import Expect
import Json.Decode as Decode
import SightReading.ExerciseIndex as ExerciseIndex exposing (ExerciseIndex)
import SightReading.PatternSet as PatternSet
import SightReading.PieceIndex exposing (PieceIndex)
import Test exposing (Test, describe, test)


{-| A piece with one excerpt at measures 0 to 3 that fits the given levels.
-}
pieceFitting : String -> List Int -> PieceIndex
pieceFitting pieceId levels =
    { pieceId = pieceId
    , analyserVersion = 0
    , grade = Nothing
    , excerpts =
        [ { firstMeasure = 0
          , lastMeasure = 3
          , tempoBpm = 100
          , fits = List.map (\level -> { level = level, adaptations = [], patterns = PatternSet.fromIds [ "time-4-4" ] }) levels
          }
        ]
    }


pieceIdsAt : Int -> ExerciseIndex -> List String
pieceIdsAt level index =
    List.map .pieceId (ExerciseIndex.atLevel level index)


shipped : String
shipped =
    """{"analyserVersion":7,"pieces":[["minuet",[[0,3,100,12,0,1,0]]],["waltz",[[2,9,120,4,0,1,0]]]]}"""


suite : Test
suite =
    describe "SightReading.ExerciseIndex"
        [ describe "fromPieces"
            [ test "lists an excerpt at a level it fits" <|
                \_ ->
                    ExerciseIndex.fromPieces [ pieceFitting "a" [ 1, 2 ], pieceFitting "b" [ 3 ] ]
                        |> pieceIdsAt 2
                        |> Expect.equal [ "a" ]
            , test "lists every way an excerpt fits a level, marking those after the first as alternatives" <|
                \_ ->
                    ExerciseIndex.fromPieces [ pieceFitting "a" [ 1, 1 ] ]
                        |> ExerciseIndex.atLevel 1
                        |> List.map .isAlternative
                        |> Expect.equal [ False, True ]
            , test "leaves an excerpt out of a level it does not fit" <|
                \_ ->
                    ExerciseIndex.fromPieces [ pieceFitting "a" [ 1, 2 ] ]
                        |> pieceIdsAt 3
                        |> Expect.equal []
            ]
        , test "union lists the entries of both indexes, the first index's first" <|
            \_ ->
                ExerciseIndex.union (ExerciseIndex.fromPieces [ pieceFitting "a" [ 1 ] ]) (ExerciseIndex.fromPieces [ pieceFitting "b" [ 1 ] ])
                    |> pieceIdsAt 1
                    |> Expect.equal [ "a", "b" ]
        , describe "shippedDecoder"
            [ test "reads the analyser version" <|
                \_ ->
                    Decode.decodeString ExerciseIndex.shippedDecoder shipped
                        |> Result.map .analyserVersion
                        |> Expect.equal (Ok 7)
            , test "lists each piece's excerpts by level" <|
                \_ ->
                    Decode.decodeString ExerciseIndex.shippedDecoder shipped
                        |> Result.map (.index >> pieceIdsAt 2)
                        |> Expect.equal (Ok [ "minuet", "waltz" ])
            , test "keeps an excerpt's measures" <|
                \_ ->
                    Decode.decodeString ExerciseIndex.shippedDecoder shipped
                        |> Result.map (.index >> ExerciseIndex.atLevel 2 >> List.map (\entry -> ( entry.firstMeasure, entry.lastMeasure )))
                        |> Expect.equal (Ok [ ( 0, 3 ), ( 2, 9 ) ])
            ]
        ]
