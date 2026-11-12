module Ui.ScorePairTest exposing (suite)

import Expect
import Progress.Attempt exposing (Mode(..))
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector
import Ui.ScorePair as ScorePair


suite : Test
suite =
    describe "Ui.ScorePair"
        [ describe "shownModes" shownModesTests
        , describe "sideBySide"
            [ test "shows one score when Perform vouches for Learn" <|
                \_ ->
                    ScorePair.sideBySide { learn = Nothing, perform = Just { percent = 0.9, perfect = False } }
                        |> Query.fromHtml
                        |> Query.findAll [ Selector.class "score-item" ]
                        |> Query.count (Expect.equal 1)
            ]
        ]


shownModesTests : List Test
shownModesTests =
    [ test "shows both modes, without scores, when nothing is scored" <|
        \_ ->
            ScorePair.shownModes { learn = Nothing, perform = Nothing }
                |> Expect.equal [ ( LearnMode, Nothing ), ( PerformMode, Nothing ) ]
    , test "shows Perform without a score beside a Learn score" <|
        \_ ->
            ScorePair.shownModes { learn = Just { percent = 0.8, perfect = False }, perform = Nothing }
                |> Expect.equal [ ( LearnMode, Just { percent = 0.8, perfect = False } ), ( PerformMode, Nothing ) ]
    , test "shows only Perform when it vouches for Learn" <|
        \_ ->
            ScorePair.shownModes { learn = Nothing, perform = Just { percent = 0.9, perfect = False } }
                |> Expect.equal [ ( PerformMode, Just { percent = 0.9, perfect = False } ) ]
    ]
