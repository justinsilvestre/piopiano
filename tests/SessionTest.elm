module SessionTest exposing (suite)

import Dict
import Expect
import Midi
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import Session exposing (BuiltInIndex(..), Session)
import Set
import Settings
import SightReading.Analysis as Analysis exposing (Candidate)
import SightReading.ExerciseIndex as ExerciseIndex
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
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
    , shippedAnalysed = Set.empty
    , builtInIndex = NotRead
    , builtInLevels = Dict.empty
    , deviceLevels = Dict.empty
    }


{-| The index of a current analysis with one candidate of four measures of 4/4 in the major key of the given signature, single notes only.
-}
analysisIn : Int -> String -> PieceIndex
analysisIn fifths pieceId =
    PieceIndex.ofAnalysis { pieceId = pieceId, analyserVersion = Analysis.version, candidates = [ candidate fifths ] }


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


shippedMinuet : Session
shippedMinuet =
    Session.setShippedLevels (Dict.fromList [ ( "minuet", Just (AtLevel 3) ) ]) empty


suite : Test
suite =
    describe "Session"
        [ pieceLevelsSuite
        , isAnalysedSuite
        , test "exerciseIndex draws on the analyses worked out on this device" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.exerciseIndex
                    |> ExerciseIndex.atLevel 1
                    |> List.map .pieceId
                    |> Expect.equal [ "own" ]
        , test "isPreparingExercises holds while the built-in pieces' index is being read" <|
            \_ ->
                Session.isPreparingExercises { empty | builtInIndex = Reading }
                    |> Expect.equal True
        ]


pieceLevelsSuite : Test
pieceLevelsSuite =
    describe "pieceLevels"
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
        , test "gives the level shipped with a built-in piece" <|
            \_ ->
                levelOf "minuet" shippedMinuet
                    |> Expect.equal (Just (AtLevel 3))
        , test "prefers a shipped level to the device's own" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "minuet") shippedMinuet
                    |> levelOf "minuet"
                    |> Expect.equal (Just (AtLevel 3))
        , test "uses the device's own level for a built-in piece shipped without one" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "minuet") empty
                    |> levelOf "minuet"
                    |> Expect.equal (Just (AtLevel 1))
        , test "forgets the device's levels when its analyses are replaced" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.setDeviceAnalyses Dict.empty
                    |> levelOf "own"
                    |> Expect.equal Nothing
        ]


isAnalysedSuite : Test
isAnalysedSuite =
    describe "isAnalysed"
        [ test "counts a built-in piece that ships analysed" <|
            \_ ->
                Session.isAnalysed shippedMinuet "minuet"
                    |> Expect.equal True
        , test "does not count a shipped analysis once the index cannot be read" <|
            \_ ->
                Session.isAnalysed { shippedMinuet | builtInIndex = Unreadable } "minuet"
                    |> Expect.equal False
        ]
