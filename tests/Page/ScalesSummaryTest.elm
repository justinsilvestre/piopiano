module Page.ScalesSummaryTest exposing (suite)

import Expect
import Page.ScalesSummary as Summary
import Scales.Item exposing (Hands(..), Item, Range(..), Shape(..), Tonality(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..))
import Test exposing (Test, describe, test)


item : Letter -> Item
item letter =
    { shape = Scale Major, start = { letter = letter, alteration = 0 }, hands = OneHand RightHand, range = Octaves 1 }


suite : Test
suite =
    describe "Page.ScalesSummary"
        [ describe "groupBy"
            [ test "keeps the order in which keys first appear" <|
                \_ ->
                    Summary.groupBy (modBy 3) [ 1, 2, 3, 4, 5, 6 ]
                        |> List.map Tuple.first
                        |> Expect.equal [ 1, 2, 0 ]
            , test "keeps the order of elements within a group" <|
                \_ ->
                    Summary.groupBy (modBy 2) [ 1, 2, 3, 4, 5 ]
                        |> Expect.equal [ ( 1, [ 1, 3, 5 ] ), ( 0, [ 2, 4 ] ) ]
            , test "gives one group for one element" <|
                \_ ->
                    Summary.groupBy identity [ 1 ] |> List.length |> Expect.equal 1
            ]
        , describe "groupByFirstKind"
            [ test "puts items of the same first kind in one group" <|
                \_ ->
                    Summary.groupByFirstKind [ item C, item D ]
                        |> List.map (Tuple.second >> List.length)
                        |> Expect.equal [ 2 ]
            ]
        , describe "levelHeading"
            [ test "names the first level Initial level" <|
                \_ -> Summary.levelHeading 0 |> Expect.equal "Initial level"
            , test "numbers the other levels out of eight" <|
                \_ -> Summary.levelHeading 3 |> Expect.equal "Level 3 of 8"
            ]
        ]
