module SessionTest exposing (suite)

import Dict
import Expect
import Midi
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import Session exposing (Session)
import Settings
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.PieceLevel exposing (PieceLevel(..))
import Test exposing (Test, describe, test)
import Time


empty : Session
empty =
    { data = { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], sightReading = Nothing, settings = Settings.default }
    , midi = Midi.unavailable
    , now = Time.millisToPosix 0
    , zone = Time.utc
    , heldKeys = []
    , assistantPassword = Nothing
    , assistant = Dict.empty
    , deviceAnalyses = Dict.empty
    , builtIns = []
    , collections = []
    , builtInAnalyses = Dict.empty
    , builtInLevels = Dict.empty
    , deviceLevels = Dict.empty
    }


{-| A current analysis with one candidate of four measures of 4/4 in the major key of the given signature, single notes only.
-}
analysisIn : Int -> String -> Analysis
analysisIn fifths pieceId =
    { pieceId = pieceId, analyserVersion = Analysis.version, candidates = [ candidate fifths ] }


candidate : Int -> Candidate
candidate fifths =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, closure = 1 }
    , patternIds = [ "quarter-notes" ]
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Just (Key.fromSignature Major fifths)
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , tempoBpm = 100
    }


levelOf : String -> Session -> Maybe PieceLevel
levelOf pieceId session =
    Dict.get pieceId (Session.pieceLevels session)


suite : Test
suite =
    describe "Session.pieceLevels"
        [ test "gives the level of a piece analysed on this device" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> levelOf "own"
                    |> Expect.equal (Just (AtLevel 1))
        , test "gives no level once a piece's analysis is removed" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.removeDeviceAnalysis "own"
                    |> levelOf "own"
                    |> Expect.equal Nothing
        , test "gives the level of a built-in piece from its shipped analysis" <|
            \_ ->
                Session.setBuiltInAnalyses (Dict.fromList [ ( "minuet", analysisIn 3 "minuet" ) ]) empty
                    |> levelOf "minuet"
                    |> Expect.equal (Just (AtLevel 3))
        , test "prefers a current shipped analysis to the device's own" <|
            \_ ->
                Session.setBuiltInAnalyses (Dict.fromList [ ( "minuet", analysisIn 3 "minuet" ) ]) empty
                    |> Session.putDeviceAnalysis (analysisIn 0 "minuet")
                    |> levelOf "minuet"
                    |> Expect.equal (Just (AtLevel 3))
        , test "uses the device's own analysis when the shipped one is out of date" <|
            \_ ->
                let
                    outdated =
                        analysisIn 3 "minuet"
                in
                Session.setBuiltInAnalyses (Dict.fromList [ ( "minuet", { outdated | analyserVersion = Analysis.version - 1 } ) ]) empty
                    |> Session.putDeviceAnalysis (analysisIn 0 "minuet")
                    |> levelOf "minuet"
                    |> Expect.equal (Just (AtLevel 1))
        , test "forgets the device's levels when its analyses are replaced" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.setDeviceAnalyses Dict.empty
                    |> levelOf "own"
                    |> Expect.equal Nothing
        ]
