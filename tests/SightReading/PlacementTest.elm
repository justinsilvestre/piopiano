module SightReading.PlacementTest exposing (suite)

import Expect
import SightReading.Placement as Placement exposing (Next(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Placement"
        [ describe "afterExercise"
            [ describe "when the notes were right at the pass mark"
                [ test "goes on to the next level" <|
                    \_ ->
                        Placement.afterExercise 3 0.7
                            |> Expect.equal (ReadLevel 4)
                ]
            , describe "when the notes were right just below the pass mark"
                [ test "places the user at the level before" <|
                    \_ ->
                        Placement.afterExercise 3 0.69
                            |> Expect.equal (PlacedAt 2)
                ]
            , describe "when the first level went poorly"
                [ test "places the user at the Initial level" <|
                    \_ ->
                        Placement.afterExercise 0 0.2
                            |> Expect.equal (PlacedAt 0)
                ]
            , describe "when the top level went well"
                [ test "places the user at Level 8" <|
                    \_ ->
                        Placement.afterExercise 8 1
                            |> Expect.equal (PlacedAt 8)
                ]
            ]
        , describe "whenNoneFits"
            [ describe "when no exercise fits a level above the first"
                [ test "places the user at the level before" <|
                    \_ ->
                        Placement.whenNoneFits 5
                            |> Expect.equal 4
                ]
            , describe "when no exercise fits the first level"
                [ test "places the user at the Initial level" <|
                    \_ ->
                        Placement.whenNoneFits 0
                            |> Expect.equal 0
                ]
            ]
        ]
