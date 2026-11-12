module Scales.ScoreRunTest exposing (suite)

import Expect
import Progress.Attempt as Progress
import Scales.Attempt exposing (Kind(..))
import Scales.AttemptFixtures exposing (scaleC)
import Scales.Item as Item exposing (Item)
import Scales.ScoreRun as ScoreRun
import Scales.Speed as Speed
import Score.Hand exposing (Hands(..))
import Score.Key exposing (Letter(..))
import Test exposing (Test, describe, test)
import Time


level : Int
level =
    3


handsTogether : Item
handsTogether =
    { scaleC | hands = Item.Together Item.Similar { left = { letter = C, alteration = 0 }, right = { letter = C, alteration = 0 } } }


{-| A Perform run through the whole of the item's score with the given hands.
-}
run : Item -> Hands -> Progress.Attempt
run item hands =
    { id = "run"
    , pieceId = Item.id item
    , sectionId = Item.id item
    , mode = Progress.PerformMode
    , hands = hands
    , tempoPercent = 50
    , accuracy = 0.4
    , timing = Just 0.7
    , wrongNotes = 3
    , stepsPlayed = 15
    , startedAt = Time.millisToPosix 5000
    , durationMs = 9000
    }


inSection : Progress.Attempt -> Progress.Attempt
inSection attempt =
    { attempt | sectionId = "section" }


suite : Test
suite =
    describe "Scales.ScoreRun.toAttempt"
        [ describe "for a one-hand item"
            [ test "records a run with that hand as played from the score" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .kind |> Expect.equal (Just FromScore)
            , test "records a run with both hands, since its score holds only that hand" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC Both) |> Maybe.map .kind |> Expect.equal (Just FromScore)
            , test "records nothing for a run with the other hand" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC LeftOnly) |> Expect.equal Nothing
            ]
        , describe "for a hands-together item"
            [ test "records a run with both hands" <|
                \_ -> ScoreRun.toAttempt level handsTogether (run handsTogether Both) |> Maybe.map .kind |> Expect.equal (Just FromScore)
            , test "records nothing for a run with one hand" <|
                \_ -> ScoreRun.toAttempt level handsTogether (run handsTogether RightOnly) |> Expect.equal Nothing
            ]
        , describe "for a run of a part of the score"
            [ test "records nothing" <|
                \_ -> ScoreRun.toAttempt level scaleC (inSection (run scaleC RightOnly)) |> Expect.equal Nothing
            ]
        , describe "for a recorded run"
            [ test "names the item" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .itemId |> Expect.equal (Just (Item.id scaleC))
            , test "keeps the run's id" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .id |> Expect.equal (Just "run")
            , test "takes the notes score from the run's accuracy" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .notes |> Expect.equal (Just 0.4)
            , test "keeps the run's timing" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .timing |> Expect.equal (Just (Just 0.7))
            , test "records the level" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .level |> Expect.equal (Just level)
            , test "records the tempo played at in beats per minute" <|
                \_ ->
                    ScoreRun.toAttempt level scaleC (run scaleC RightOnly)
                        |> Maybe.map .tempoBpm
                        |> Expect.equal (Just (round (toFloat (Speed.beatsPerMinute level scaleC) / 2)))
            , test "keeps the run's start" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .startedAt |> Expect.equal (Just (Time.millisToPosix 5000))
            , test "keeps the run's duration" <|
                \_ -> ScoreRun.toAttempt level scaleC (run scaleC RightOnly) |> Maybe.map .durationMs |> Expect.equal (Just 9000)
            ]
        ]
