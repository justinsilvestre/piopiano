module SightReading.PreparationTest exposing (suite)

import Dict
import Expect
import SightReading exposing (Sources(..))
import SightReading.Analysis as Analysis
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import SightReading.Preparation as Preparation
import Test exposing (Test, describe, test)


analysedBy : Int -> String -> PieceIndex
analysedBy analyserVersion pieceId =
    PieceIndex.withoutExcerpts pieceId analyserVersion


own : { id : String, isBuiltIn : Bool }
own =
    { id = "own", isBuiltIn = False }


builtIn : { id : String, isBuiltIn : Bool }
builtIn =
    { id = "built", isBuiltIn = True }


nothingShipped : String -> Bool
nothingShipped _ =
    False


suite : Test
suite =
    describe "SightReading.Preparation"
        [ waitingCountSuite
        , isAnalysedSuite
        ]


isAnalysedSuite : Test
isAnalysedSuite =
    describe "isAnalysed"
        [ test "counts a piece whose analysis is shipped" <|
            \_ ->
                Preparation.isAnalysed (\id -> id == "built") Dict.empty "built"
                    |> Expect.equal True
        , test "counts a piece with a current analysis on the device" <|
            \_ ->
                Preparation.isAnalysed nothingShipped (Dict.singleton "own" (analysedBy Analysis.version "own")) "own"
                    |> Expect.equal True
        , test "does not count a piece whose analysis on the device is out of date" <|
            \_ ->
                Preparation.isAnalysed nothingShipped (Dict.singleton "own" (analysedBy (Analysis.version - 1) "own")) "own"
                    |> Expect.equal False
        ]


waitingCountSuite : Test
waitingCountSuite =
    describe "waitingCount"
        [ test "counts a piece with no analysis" <|
            \_ ->
                Preparation.waitingCount OwnAndBuiltIn (always False) [ own, builtIn ]
                    |> Expect.equal 2
        , test "does not count an analysed piece" <|
            \_ ->
                Preparation.waitingCount OwnAndBuiltIn (\id -> id == "own") [ own ]
                    |> Expect.equal 0
        , test "leaves out built-in pieces when only own pieces are used" <|
            \_ ->
                Preparation.waitingCount OwnPieces (always False) [ own, builtIn ]
                    |> Expect.equal 1
        ]
