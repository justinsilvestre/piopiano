module SightReading.PreparationTest exposing (suite)

import Dict
import Expect
import SightReading exposing (Sources(..))
import SightReading.Analysis as Analysis exposing (Analysis)
import SightReading.Preparation as Preparation
import Test exposing (Test, describe, test)


analysisWith : Int -> String -> Analysis
analysisWith analyserVersion pieceId =
    { pieceId = pieceId, analyserVersion = analyserVersion, candidates = [] }


own : { id : String, isBuiltIn : Bool }
own =
    { id = "own", isBuiltIn = False }


builtIn : { id : String, isBuiltIn : Bool }
builtIn =
    { id = "built", isBuiltIn = True }


suite : Test
suite =
    describe "SightReading.Preparation"
        [ waitingCountSuite
        , combineSuite
        ]


combineSuite : Test
combineSuite =
    describe "combine"
        [ test "uses a shipped analysis for a piece not analysed on the device" <|
            \_ ->
                Preparation.combine (Dict.singleton "built" (analysisWith Analysis.version "built")) Dict.empty
                    |> Dict.get "built"
                    |> Expect.equal (Just (analysisWith Analysis.version "built"))
        , test "uses a current shipped analysis over an outdated one from the device" <|
            \_ ->
                Preparation.combine (Dict.singleton "built" (analysisWith Analysis.version "built")) (Dict.singleton "built" (analysisWith (Analysis.version - 1) "built"))
                    |> Dict.get "built"
                    |> Expect.equal (Just (analysisWith Analysis.version "built"))
        , test "keeps the device's analysis when the shipped one is out of date" <|
            \_ ->
                Preparation.combine (Dict.singleton "built" (analysisWith (Analysis.version - 1) "built")) (Dict.singleton "built" (analysisWith Analysis.version "built"))
                    |> Dict.get "built"
                    |> Expect.equal (Just (analysisWith Analysis.version "built"))
        , test "keeps the device's analyses of other pieces" <|
            \_ ->
                Preparation.combine Dict.empty (Dict.singleton "own" (analysisWith Analysis.version "own"))
                    |> Dict.get "own"
                    |> Expect.equal (Just (analysisWith Analysis.version "own"))
        ]


waitingCountSuite : Test
waitingCountSuite =
    describe "waitingCount"
        [ test "counts a piece with no analysis" <|
            \_ ->
                Preparation.waitingCount OwnAndBuiltIn Dict.empty [ own, builtIn ]
                    |> Expect.equal 2
        , test "counts a piece whose analysis is out of date" <|
            \_ ->
                Preparation.waitingCount OwnAndBuiltIn (Dict.singleton "own" (analysisWith (Analysis.version - 1) "own")) [ own ]
                    |> Expect.equal 1
        , test "does not count a piece with a current analysis" <|
            \_ ->
                Preparation.waitingCount OwnAndBuiltIn (Dict.singleton "own" (analysisWith Analysis.version "own")) [ own ]
                    |> Expect.equal 0
        , test "leaves out built-in pieces when only own pieces are used" <|
            \_ ->
                Preparation.waitingCount OwnPieces Dict.empty [ own, builtIn ]
                    |> Expect.equal 1
        ]
