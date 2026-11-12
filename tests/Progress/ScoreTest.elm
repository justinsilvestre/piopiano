module Progress.ScoreTest exposing (suite)

import Expect
import Progress.Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score exposing (Medal(..))
import Score.Hand exposing (Hands(..))
import Test exposing (Test, describe, test)
import Time


learn : Float -> Attempt
learn accuracy =
    { id = "a", pieceId = "p", sectionId = "s", mode = LearnMode, hands = Both, tempoPercent = 100, accuracy = accuracy, timing = Nothing, wrongNotes = 0, stepsPlayed = 10, startedAt = Time.millisToPosix 0, durationMs = 1000 }


perform : Float -> Maybe Float -> Int -> Attempt
perform accuracy timing tempoPercent =
    { id = "a", pieceId = "p", sectionId = "s", mode = PerformMode, hands = Both, tempoPercent = tempoPercent, accuracy = accuracy, timing = timing, wrongNotes = 0, stepsPlayed = 10, startedAt = Time.millisToPosix 0, durationMs = 1000 }


withWrongNotes : Int -> Attempt -> Attempt
withWrongNotes wrongNotes attempt =
    { attempt | wrongNotes = wrongNotes }


withHands : Hands -> Attempt -> Attempt
withHands hands attempt =
    { attempt | hands = hands }


suite : Test
suite =
    describe "Progress.Score"
        [ describe "learned"
            [ test "counts a Perform run that beats every Learn run" <|
                \_ -> Score.learned Both [ learn 0.8, perform 1 (Just 0.9) 100 ] |> Maybe.map .percent |> Expect.equal (Just 0.9)
            , test "keeps a Learn run that beats every Perform run" <|
                \_ -> Score.learned Both [ learn 0.95, perform 1 (Just 0.9) 100 ] |> Maybe.map .percent |> Expect.equal (Just 0.95)
            ]
        , describe "shown"
            [ test "shows the Perform score" <|
                \_ -> (Score.shown Both [ learn 0.8, perform 1 (Just 0.9) 100 ]).perform |> Maybe.map .percent |> Expect.equal (Just 0.9)
            , test "hides a Learn score no higher than the Perform score" <|
                \_ -> (Score.shown Both [ learn 0.9, perform 1 (Just 0.9) 100 ]).learn |> Expect.equal Nothing
            , test "shows a Learn score higher than the Perform score" <|
                \_ -> (Score.shown Both [ learn 0.95, perform 1 (Just 0.9) 100 ]).learn |> Maybe.map .percent |> Expect.equal (Just 0.95)
            , test "shows a Learn score when there is no Perform score" <|
                \_ -> (Score.shown Both [ learn 0.5 ]).learn |> Maybe.map .percent |> Expect.equal (Just 0.5)
            , test "shows a perfect Learn score above an equal Perform score that is not perfect" <|
                \_ -> (Score.shown Both [ learn 1, perform 1 (Just 1) 100 |> withWrongNotes 1 ]).learn |> Maybe.map .perfect |> Expect.equal (Just True)
            , test "counts only the given hands" <|
                \_ -> (Score.shown Both [ learn 0.95, perform 1 (Just 1) 100 |> withHands RightOnly ]).learn |> Maybe.map .percent |> Expect.equal (Just 0.95)
            ]
        , describe "ofAttempt"
            [ describe "in Learn mode"
                [ test "scores the accuracy" <|
                    \_ -> (Score.ofAttempt (learn 0.8)).percent |> Expect.within (Expect.Absolute 1.0e-9) 0.8
                , test "is perfect with every note right and none wrong" <|
                    \_ -> (Score.ofAttempt (learn 1)).perfect |> Expect.equal True
                , test "is not perfect with a wrong note" <|
                    \_ -> (Score.ofAttempt (withWrongNotes 1 (learn 1))).perfect |> Expect.equal False
                ]
            , describe "in Perform mode"
                [ test "multiplies the notes by the share in time" <|
                    \_ -> (Score.ofAttempt (perform 0.9 (Just 0.5) 100)).percent |> Expect.within (Expect.Absolute 1.0e-9) 0.45
                , test "scales by a tempo below full speed" <|
                    \_ -> (Score.ofAttempt (perform 1 (Just 1) 60)).percent |> Expect.within (Expect.Absolute 1.0e-9) 0.6
                , test "does not reward a tempo above full speed" <|
                    \_ -> (Score.ofAttempt (perform 1 (Just 1) 120)).percent |> Expect.within (Expect.Absolute 1.0e-9) 1
                , test "scores zero without a timing" <|
                    \_ -> (Score.ofAttempt (perform 0 Nothing 100)).percent |> Expect.within (Expect.Absolute 1.0e-9) 0
                , test "is perfect when clean and in time at full tempo" <|
                    \_ -> (Score.ofAttempt (perform 1 (Just 1) 100)).perfect |> Expect.equal True
                , test "is not perfect below full tempo" <|
                    \_ -> (Score.ofAttempt (perform 1 (Just 1) 90)).perfect |> Expect.equal False
                ]
            ]
        , describe "best"
            [ test "is nothing without attempts in that mode" <|
                \_ -> Score.best PerformMode Both [ learn 1 ] |> Expect.equal Nothing
            , test "ignores attempts with other hands" <|
                \_ -> Score.best LearnMode Both [ withHands RightOnly (learn 1) ] |> Expect.equal Nothing
            , test "is the best ever, however old" <|
                \_ -> Score.best LearnMode Both [ learn 0.5, learn 0.6, learn 0.7, learn 0.9 ] |> Maybe.map .percent |> Expect.equal (Just 0.9)
            , test "prefers a perfect run to an equal score" <|
                \_ -> Score.best LearnMode Both [ withWrongNotes 2 (learn 1), learn 1 ] |> Maybe.map .perfect |> Expect.equal (Just True)
            ]
        , describe "medal"
            [ test "is none below 70 percent" <|
                \_ -> Score.medal { percent = 0.69, perfect = False } |> Expect.equal Nothing
            , test "is bronze from 70 percent" <|
                \_ -> Score.medal { percent = 0.7, perfect = False } |> Expect.equal (Just Bronze)
            , test "is silver from 85 percent" <|
                \_ -> Score.medal { percent = 0.85, perfect = False } |> Expect.equal (Just Silver)
            , test "is gold from 95 percent" <|
                \_ -> Score.medal { percent = 1, perfect = False } |> Expect.equal (Just Gold)
            , test "is perfect for a perfect run" <|
                \_ -> Score.medal { percent = 1, perfect = True } |> Expect.equal (Just Perfect)
            ]
        , describe "nextMedal"
            [ test "is bronze at 70 percent without a score" <|
                \_ -> Score.nextMedal Nothing |> Expect.equal (Just ( Bronze, 0.7 ))
            , test "is gold at 95 percent after silver" <|
                \_ -> Score.nextMedal (Just { percent = 0.88, perfect = False }) |> Expect.equal (Just ( Gold, 0.95 ))
            , test "is perfect after gold" <|
                \_ -> Score.nextMedal (Just { percent = 0.97, perfect = False }) |> Expect.equal (Just ( Perfect, 1 ))
            , test "is nothing after perfect" <|
                \_ -> Score.nextMedal (Just { percent = 1, perfect = True }) |> Expect.equal Nothing
            ]
        , describe "percentLabel"
            [ test "rounds down so a near miss never shows as 100 percent" <|
                \_ -> Score.percentLabel 0.996 |> Expect.equal "99%"
            ]
        , describe "totalDurationMs"
            [ test "adds up every attempt's duration" <|
                \_ -> Score.totalDurationMs [ learn 1, learn 0.5 ] |> Expect.equal 2000
            ]
        ]
