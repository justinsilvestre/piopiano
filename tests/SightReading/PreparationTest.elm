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
    describe "SightReading.Preparation.waitingCount"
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
