module SightReading.PieceLevelTest exposing (suite)

import Expect
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis exposing (Analysis, Candidate)
import SightReading.PieceLevel as PieceLevel exposing (PieceLevel(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.PieceLevel.ofAnalysis"
        [ test "gives no level to a piece without candidates" <|
            \_ ->
                PieceLevel.ofAnalysis (analysisOf [])
                    |> Expect.equal Nothing
        , test "places a piece with only Level 1 patterns at Level 1" <|
            \_ ->
                PieceLevel.ofAnalysis (analysisOf [ candidate 0 1 [ "quarter-notes", "half-notes" ] ])
                    |> Expect.equal (Just (AtLevel 1))
        , test "places a piece at the level of its hardest candidate" <|
            \_ ->
                PieceLevel.ofAnalysis (analysisOf [ candidate 0 1 [ "quarter-notes" ], candidate 3 1 [ "key-three-sharps" ] ])
                    |> Expect.equal (Just (AtLevel 3))
        , test "places a piece with chords larger than any level allows beyond the levels" <|
            \_ ->
                PieceLevel.ofAnalysis (analysisOf [ candidate 0 4 [ "quarter-notes" ] ])
                    |> Expect.equal (Just BeyondLevels)
        , test "places a piece in a key no level allows beyond the levels" <|
            \_ ->
                PieceLevel.ofAnalysis (analysisOf [ candidate 7 1 [ "quarter-notes" ] ])
                    |> Expect.equal (Just BeyondLevels)
        ]


analysisOf : List Candidate -> Analysis
analysisOf candidates =
    { pieceId = "piece", analyserVersion = 0, candidates = candidates }


{-| Four measures of 4/4 in the major key of the given signature, with the given chord size in the right hand.
-}
candidate : Int -> Int -> List String -> Candidate
candidate fifths notesPerHand patternIds =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, closure = 1 }
    , patternIds = patternIds
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Just (Key.fromSignature Major fifths)
    , maxNotesRight = notesPerHand
    , maxNotesLeft = 0
    , tempoBpm = 100
    }
