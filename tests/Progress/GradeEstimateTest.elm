module Progress.GradeEstimateTest exposing (suite)

import Dict exposing (Dict)
import Expect
import Progress.Attempt exposing (Attempt)
import Progress.AttemptFixtures exposing (atDay, learn, onSection, perform)
import Progress.GradeEstimate as GradeEstimate exposing (Signal(..))
import Score.Hand exposing (Hands(..))
import SightReading.PieceGrade exposing (PieceGrade)
import Test exposing (Test, describe, test)
import Time


{-| Noon UTC on day 100, counted from 1 January 1970.
-}
now : Time.Posix
now =
    (atDay 100 (learn "a" 0)).startedAt


grades : Dict String PieceGrade
grades =
    Dict.fromList [ ( "easy", { grade = 1, harderPassage = Nothing } ), ( "hard", { grade = 4, harderPassage = Nothing } ) ]


withRightHandOnly : Attempt -> Attempt
withRightHandOnly attempt =
    { attempt | hands = RightOnly }


suite : Test
suite =
    describe "Progress.GradeEstimate.estimate"
        [ describe "with pieces performed recently to Silver or better"
            [ test "gives the highest grade among them" <|
                \_ ->
                    GradeEstimate.estimate now grades (Just 2) [ perform "easy" 0.9 |> atDay 90, perform "hard" 0.9 |> atDay 95 ]
                        |> Expect.equal { grade = 4, signal = FromPieces }
            , test "ignores pieces performed below Silver" <|
                \_ ->
                    GradeEstimate.estimate now grades Nothing [ perform "easy" 0.9 |> atDay 90, perform "hard" 0.8 |> atDay 95 ]
                        |> Expect.equal { grade = 1, signal = FromPieces }
            , test "ignores pieces performed more than 60 days ago" <|
                \_ ->
                    GradeEstimate.estimate now grades Nothing [ perform "easy" 0.9 |> atDay 90, perform "hard" 0.9 |> atDay 39 ]
                        |> Expect.equal { grade = 1, signal = FromPieces }
            , test "ignores runs over a section" <|
                \_ ->
                    GradeEstimate.estimate now grades Nothing [ perform "easy" 0.9 |> atDay 90, perform "hard" 0.9 |> onSection "s" |> atDay 95 ]
                        |> Expect.equal { grade = 1, signal = FromPieces }
            , test "ignores runs with one hand" <|
                \_ ->
                    GradeEstimate.estimate now grades Nothing [ perform "easy" 0.9 |> atDay 90, perform "hard" 0.9 |> withRightHandOnly |> atDay 95 ]
                        |> Expect.equal { grade = 1, signal = FromPieces }
            , test "ignores Learn runs" <|
                \_ ->
                    GradeEstimate.estimate now grades Nothing [ perform "easy" 0.9 |> atDay 90, learn "hard" 1 |> atDay 95 ]
                        |> Expect.equal { grade = 1, signal = FromPieces }
            , test "ignores pieces without a known grade" <|
                \_ ->
                    GradeEstimate.estimate now grades (Just 2) [ perform "unknown" 0.9 |> atDay 95 ]
                        |> Expect.equal { grade = 2, signal = FromScalesLevel }
            ]
        , test "falls back to the scales level" <|
            \_ ->
                GradeEstimate.estimate now grades (Just 3) []
                    |> Expect.equal { grade = 3, signal = FromScalesLevel }
        , test "falls back to Initial without a signal" <|
            \_ ->
                GradeEstimate.estimate now grades Nothing []
                    |> Expect.equal { grade = 0, signal = NoSignal }
        ]
