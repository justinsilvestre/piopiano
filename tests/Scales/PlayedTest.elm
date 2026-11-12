module Scales.PlayedTest exposing (suite)

import Expect
import Scales.Attempt exposing (Kind(..))
import Scales.AttemptFixtures exposing (attempt, scaleC, scaleD)
import Scales.Item as Item
import Scales.Played as Played
import Test exposing (Test, describe, test)


itemId : String
itemId =
    Item.id scaleC


suite : Test
suite =
    describe "Scales.Played.isPlayedFromScore"
        [ test "is false without attempts" <|
            \_ -> Played.isPlayedFromScore itemId [] |> Expect.equal False
        , test "is true after a run from the score" <|
            \_ -> Played.isPlayedFromScore itemId [ attempt FromScore scaleC 1000 0.2 ] |> Expect.equal True
        , test "is false after a run from the score of another item" <|
            \_ -> Played.isPlayedFromScore itemId [ attempt FromScore scaleD 1000 1 ] |> Expect.equal False
        , describe "for a user who played the item from memory before runs from the score were recorded"
            [ test "is true after a daily attempt" <|
                \_ -> Played.isPlayedFromScore itemId [ attempt Daily scaleC 1000 0.2 ] |> Expect.equal True
            , test "is true after an attempt played again" <|
                \_ -> Played.isPlayedFromScore itemId [ attempt Again scaleC 1000 0.2 ] |> Expect.equal True
            , test "is true after a level-check attempt" <|
                \_ -> Played.isPlayedFromScore itemId [ attempt LevelCheck scaleC 1000 0.2 ] |> Expect.equal True
            , test "is true after a practice attempt" <|
                \_ -> Played.isPlayedFromScore itemId [ attempt Practice scaleC 1000 0.2 ] |> Expect.equal True
            ]
        ]
