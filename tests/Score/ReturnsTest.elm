module Score.ReturnsTest exposing (suite)

import Expect
import MeasureFixtures exposing (Bar, bar, measuresOf, stepsOf, transposed)
import Score.Outline as Outline
import Score.Returns as Returns exposing (Return)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.Returns.find"
        [ test "finds a passage that returns as written" <|
            \_ ->
                find (theme ++ other ++ theme)
                    |> Expect.equal [ { start = 8, original = 0, length = 4, shift = 0, exact = True } ]
        , test "finds a passage that returns in another key" <|
            \_ ->
                find (theme ++ other ++ List.map (transposed 7) theme)
                    |> List.map .shift
                    |> Expect.equal [ 7 ]
        , test "finds a passage that returns with a small change" <|
            \_ ->
                find (theme ++ other ++ List.take 3 theme ++ [ bar [ ( 0, [ 60 ] ), ( 1, [ 64 ] ), ( 2, [ 67 ] ), ( 3, [ 72, 76 ] ) ] ])
                    |> List.map .exact
                    |> Expect.equal [ False ]
        , test "ignores a passage of fewer than four measures that comes back" <|
            \_ ->
                find (List.take 3 theme ++ other ++ List.take 3 theme)
                    |> Expect.equal []
        , test "ignores measures that follow on from an earlier match" <|
            \_ ->
                find (theme ++ other ++ theme ++ theme)
                    |> List.map .start
                    |> Expect.equal [ 8, 12 ]
        ]


find : List Bar -> List Return
find bars =
    Returns.find (Outline.build (measuresOf bars) (stepsOf bars))


theme : List Bar
theme =
    [ bar [ ( 0, [ 60 ] ), ( 1, [ 64 ] ), ( 2, [ 67 ] ), ( 3, [ 64 ] ) ]
    , bar [ ( 0, [ 65 ] ), ( 1, [ 69 ] ), ( 2, [ 67 ] ), ( 3, [ 65 ] ) ]
    , bar [ ( 0, [ 64 ] ), ( 1, [ 67 ] ), ( 2, [ 59 ] ), ( 3, [ 62 ] ) ]
    , bar [ ( 0, [ 60 ] ), ( 1, [ 64 ] ), ( 2, [ 67 ] ), ( 3, [ 72 ] ) ]
    ]


other : List Bar
other =
    List.map (\pitch -> bar [ ( 0, [ pitch ] ), ( 2, [ pitch + 2 ] ) ]) [ 57, 59, 62, 55 ]
