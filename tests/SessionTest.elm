module SessionTest exposing (suite)

import Bundle exposing (Data)
import Dict
import Expect
import Fixtures
import Library.Piece exposing (Piece)
import Midi
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import Session exposing (BuiltInIndex(..), Session)
import Set
import Settings
import SightReading.Analysis as Analysis exposing (Candidate)
import SightReading.ExerciseIndex as ExerciseIndex
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import Test exposing (Test, describe, test)
import Time


empty : Session
empty =
    { data = { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = Nothing, settings = Settings.default }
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
    , builtInGrades = Dict.empty
    , deviceGrades = Dict.empty
    }


{-| The index of a current analysis with one candidate of four measures of 4/4 in the major key of the given signature, single notes only.
-}
analysisIn : Int -> String -> PieceIndex
analysisIn fifths pieceId =
    PieceIndex.ofAnalysis { pieceId = pieceId, analyserVersion = Analysis.version, candidates = [ candidate fifths ] }


candidate : Int -> Candidate
candidate fifths =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 66, 73 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
    , patternIds = [ "quarter-notes" ]
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Just (Key.fromSignature Major fifths)
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , tempoBpm = 100
    , handPatternIds = Nothing
    , rightHand = Just Fixtures.handFit
    , leftHand = Nothing
    , busiestHalfNote = 2
    , fingerprint = 0
    , longestIrregularTuplet = 0
    , variants = Analysis.noVariants
    }


ownPiece : String -> Piece
ownPiece id =
    { id = id, title = id, composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = id ++ ".musicxml", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 0, edition = Nothing }


withPieces : List Piece -> Data -> Data
withPieces pieces data =
    { data | pieces = pieces }


gradeOf : String -> Session -> Maybe Int
gradeOf pieceId session =
    Dict.get pieceId (Session.pieceGrades session) |> Maybe.map .grade


shippedMinuet : Session
shippedMinuet =
    Session.setShippedGrades (Dict.fromList [ ( "minuet", Just { grade = 3, harderPassage = Nothing } ) ]) empty


suite : Test
suite =
    describe "Session"
        [ pieceGradesSuite
        , isAnalysedSuite
        , test "exerciseIndex draws on the analyses worked out on this device" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.exerciseIndex
                    |> ExerciseIndex.atLevel 1
                    |> List.filter (not << .isAlternative)
                    |> List.map .pieceId
                    |> Expect.equal [ "own" ]
        , test "ownPiecesWaitingForAnalysis gives the user's pieces with no current analysis" <|
            \_ ->
                { empty | data = withPieces [ ownPiece "analysed", ownPiece "new" ] empty.data }
                    |> Session.putDeviceAnalysis (analysisIn 0 "analysed")
                    |> Session.ownPiecesWaitingForAnalysis
                    |> List.map .id
                    |> Expect.equal [ "new" ]
        , test "isPreparingExercises holds while the built-in pieces' index is being read" <|
            \_ ->
                Session.isPreparingExercises { empty | builtInIndex = Reading }
                    |> Expect.equal True
        ]


pieceGradesSuite : Test
pieceGradesSuite =
    describe "pieceGrades"
        [ test "gives the grade of a piece analysed on this device" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> gradeOf "own"
                    |> Expect.equal (Just 0)
        , test "gives no grade once a piece's analysis is removed" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.removeDeviceAnalysis "own"
                    |> gradeOf "own"
                    |> Expect.equal Nothing
        , test "gives the grade shipped with a built-in piece" <|
            \_ ->
                gradeOf "minuet" shippedMinuet
                    |> Expect.equal (Just 3)
        , test "prefers a shipped grade to the device's own" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "minuet") shippedMinuet
                    |> gradeOf "minuet"
                    |> Expect.equal (Just 3)
        , test "uses the device's own grade for a built-in piece shipped without one" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "minuet") empty
                    |> gradeOf "minuet"
                    |> Expect.equal (Just 0)
        , test "forgets the device's grades when its analyses are replaced" <|
            \_ ->
                Session.putDeviceAnalysis (analysisIn 0 "own") empty
                    |> Session.setDeviceAnalyses Dict.empty
                    |> gradeOf "own"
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
