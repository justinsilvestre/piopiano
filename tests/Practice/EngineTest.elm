module Practice.EngineTest exposing (suite)

import Expect
import Fixtures exposing (chord, note, rest, step, tied)
import Practice.Engine as Engine exposing (Event(..))
import Score.Hand exposing (Hand(..), Hands(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


twoSteps : List Step
twoSteps =
    [ step 0 0 [ note RightHand 60, note LeftHand 48 ]
    , step 1 0.25 [ note RightHand 62 ]
    ]


suite : Test
suite =
    describe "Practice.Engine"
        [ describe "when started"
            [ test "waits at the first step for the chosen hands' keys" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.pendingMidis
                        |> Expect.equal [ 48, 60 ]
            , test "skips leading rests" <|
                \_ ->
                    Engine.start Both [ rest 0 0, step 1 0.25 [ note RightHand 60 ] ]
                        |> Engine.currentStep
                        |> Maybe.map .index
                        |> Expect.equal (Just 1)
            , test "skips steps that only hold tied notes" <|
                \_ ->
                    Engine.start Both [ step 0 0 [ tied RightHand 60 ], step 1 0.5 [ note RightHand 62 ] ]
                        |> Engine.pendingMidis
                        |> Expect.equal [ 62 ]
            , test "is finished at once when no step requires a key" <|
                \_ ->
                    Engine.start Both [ rest 0 0 ]
                        |> Engine.isFinished
                        |> Expect.equal True
            ]
        , describe "when the right key is played"
            [ test "advances to the next step" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 1, passed = List.take 1 twoSteps })
            , test "finishes after the last step" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn 60
                        |> Tuple.first
                        |> Engine.noteOn 62
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 2, hands = RightOnly })
            , test "reports a chord in progress until every key is down" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            , test "completes a chord regardless of key order" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn 48
                        |> Tuple.first
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 1, passed = List.take 1 twoSteps })
            , test "passes over intervening rests in one advance" <|
                \_ ->
                    Engine.start Both [ step 0 0 (chord RightHand [ 60 ]), rest 1 0.25, rest 2 0.5, step 3 0.75 (chord RightHand [ 62 ]) ]
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 3, passed = [ step 0 0 (chord RightHand [ 60 ]), rest 1 0.25, rest 2 0.5 ] })
            ]
        , describe "when a wrong key is played"
            [ test "reports the wrong note" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn 61
                        |> Tuple.second
                        |> Expect.equal (WrongNote 61)
            , test "does not advance" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn 61
                        |> Tuple.first
                        |> Engine.pendingMidis
                        |> Expect.equal [ 48, 60 ]
            , test "lowers the accuracy" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn 61
                        |> Tuple.first
                        |> Engine.noteOn 60
                        |> Tuple.first
                        |> Engine.accuracy
                        |> Expect.within (Expect.Absolute 0.001) 0.5
            , test "ignores a repeated correct key within a chord" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn 60
                        |> Tuple.first
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            ]
        , describe "when practicing one hand"
            [ test "requires only that hand's keys" <|
                \_ ->
                    Engine.start LeftOnly twoSteps
                        |> Engine.pendingMidis
                        |> Expect.equal [ 48 ]
            , test "finishes when that hand has no more notes" <|
                \_ ->
                    Engine.start LeftOnly twoSteps
                        |> Engine.noteOn 48
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 1, hands = LeftOnly })
            ]
        , describe "when jumping to a step"
            [ test "waits at the first requiring step from there" <|
                \_ ->
                    Engine.start Both (twoSteps ++ [ rest 2 0.5, step 3 0.75 (chord LeftHand [ 50 ]) ])
                        |> Engine.jumpTo 2
                        |> Engine.pendingMidis
                        |> Expect.equal [ 50 ]
            , test "ignores keys once finished" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.jumpTo 5
                        |> Engine.noteOn 60
                        |> Tuple.second
                        |> Expect.equal Ignored
            ]
        ]
