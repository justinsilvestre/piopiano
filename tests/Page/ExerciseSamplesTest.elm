module Page.ExerciseSamplesTest exposing (suite)

import Expect
import Page.ExerciseSamples as ExerciseSamples
import Set
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.ExerciseSamples.spreadPick"
        [ test "takes every item when there are no more than asked for" <|
            \_ ->
                ExerciseSamples.spreadPick 0 3 [ "a", "b" ]
                    |> Expect.equal [ "a", "b" ]
        , test "spreads the picks evenly over the list" <|
            \_ ->
                ExerciseSamples.spreadPick 0 3 (List.range 0 8)
                    |> Expect.equal [ 0, 3, 6 ]
        , test "gives other picks for another shuffle" <|
            \_ ->
                ExerciseSamples.spreadPick 1 3 (List.range 0 99)
                    |> Expect.notEqual (ExerciseSamples.spreadPick 0 3 (List.range 0 99))
        , test "never picks the same item twice" <|
            \_ ->
                ExerciseSamples.spreadPick 5 3 (List.range 0 3)
                    |> Set.fromList
                    |> Set.size
                    |> Expect.equal 3
        ]
