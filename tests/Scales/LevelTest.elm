module Scales.LevelTest exposing (suite)

import Expect
import List.Extra
import Scales.Level as Level
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Scales.Level"
        [ test "all lists the Initial level and then Levels 1 to 8" <|
            \_ ->
                Level.all
                    |> Expect.equal [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ]
        , test "description gives each level its own line" <|
            \_ ->
                Level.all
                    |> List.map Level.description
                    |> List.filter (not << String.isEmpty)
                    |> List.Extra.unique
                    |> List.length
                    |> Expect.equal 9
        ]
