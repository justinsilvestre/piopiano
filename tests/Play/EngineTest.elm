module Play.EngineTest exposing (suite)

import Expect
import Fixtures exposing (chord, lasting, note, rest, step, tied)
import Play.Engine as Engine exposing (Engine, Event(..))
import Score.Hand exposing (Hand(..), Hands(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


config : Hands -> Engine.Config
config hands =
    { hands = hands, matchWindow = 0.2, timingTolerance = 0.1 }


{-| Two right-hand quarter notes due at 1 and 1.5 seconds.
-}
twoSteps : List ( Step, Float )
twoSteps =
    [ ( step 0 0 [ note RightHand 60 ], 1.0 )
    , ( step 1 0.25 [ note RightHand 62 ], 1.5 )
    ]


startBoth : List ( Step, Float ) -> Engine
startBoth =
    Engine.start (config Both)


strike : List ( Float, Int ) -> Engine -> Engine
strike presses engine =
    List.foldl (\( seconds, midi ) current -> Engine.noteOn seconds midi current |> Tuple.first) engine presses


eventOf : Float -> Int -> Engine -> Event
eventOf seconds midi engine =
    Engine.noteOn seconds midi engine |> Tuple.second


stepOf : Event -> Maybe Int
stepOf event =
    case event of
        Correct { step } ->
            Just step

        Wrong { step } ->
            step

        Ignored ->
            Nothing


summaryAfter : List ( Float, Int ) -> List ( Step, Float ) -> Engine.Summary
summaryAfter presses steps =
    startBoth steps |> strike presses |> Engine.finish


suite : Test
suite =
    describe "Play.Engine"
        [ describe "when a required key is struck"
            [ test "within the timing tolerance, marks it correct and in time" <|
                \_ ->
                    startBoth twoSteps
                        |> eventOf 1.05 60
                        |> Expect.equal (Correct { step = 0, midi = 60, inTime = True })
            , test "within the match window but outside the tolerance, marks it correct and not in time" <|
                \_ ->
                    startBoth twoSteps
                        |> eventOf 0.85 60
                        |> Expect.equal (Correct { step = 0, midi = 60, inTime = False })
            , test "within the windows of two steps, gives it to the nearer one" <|
                \_ ->
                    startBoth [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( step 1 0.25 [ note RightHand 60 ], 1.3 ) ]
                        |> eventOf 1.18 60
                        |> stepOf
                        |> Expect.equal (Just 1)
            , test "nearer the preceding step, credits it to the step that requires it" <|
                \_ ->
                    startBoth [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( step 1 0.25 [ note RightHand 62 ], 1.3 ) ]
                        |> eventOf 1.12 62
                        |> stepOf
                        |> Expect.equal (Just 1)
            , test "twice in one window, ignores the second strike" <|
                \_ ->
                    startBoth twoSteps
                        |> strike [ ( 1.0, 60 ) ]
                        |> eventOf 1.05 60
                        |> Expect.equal Ignored
            ]
        , describe "when a key no nearby step requires is struck"
            [ test "marks it wrong at the step" <|
                \_ ->
                    startBoth twoSteps
                        |> eventOf 1.0 61
                        |> Expect.equal (Wrong { step = Just 0, midi = 61 })
            , test "counts it once" <|
                \_ ->
                    summaryAfter [ ( 1.0, 61 ) ] twoSteps
                        |> .wrongCount
                        |> Expect.equal 1
            , test "twice in one window, counts it once" <|
                \_ ->
                    summaryAfter [ ( 1.0, 61 ), ( 1.1, 61 ) ] twoSteps
                        |> .wrongCount
                        |> Expect.equal 1
            , test "between the steps' windows, marks it wrong at no step" <|
                \_ ->
                    startBoth twoSteps
                        |> eventOf 1.25 61
                        |> Expect.equal (Wrong { step = Nothing, midi = 61 })
            , test "keeps the step's marks of the wrong key" <|
                \_ ->
                    startBoth twoSteps
                        |> strike [ ( 1.0, 61 ) ]
                        |> Engine.marks 0
                        |> .wrong
                        |> Expect.equal [ 61 ]
            ]
        , describe "when a key is struck during the count-in"
            [ test "ignores it" <|
                \_ ->
                    startBoth twoSteps
                        |> eventOf 0.5 61
                        |> Expect.equal Ignored
            , test "does not count it as wrong" <|
                \_ ->
                    summaryAfter [ ( 0.5, 61 ) ] twoSteps
                        |> .wrongCount
                        |> Expect.equal 0
            ]
        , describe "when a note is still sounding from an earlier step"
            [ test "ignores a held note struck again" <|
                \_ ->
                    startBoth [ ( step 0 0 [ lasting 0.5 RightHand 60, note LeftHand 48 ], 1.0 ), ( step 1 0.25 [ note LeftHand 50 ], 1.5 ) ]
                        |> eventOf 1.5 60
                        |> Expect.equal Ignored
            , test "ignores a tied note struck again" <|
                \_ ->
                    startBoth [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( step 1 0.25 [ tied RightHand 60, note LeftHand 50 ], 1.5 ) ]
                        |> eventOf 1.5 60
                        |> Expect.equal Ignored
            , test "does not require a tied note again" <|
                \_ ->
                    summaryAfter [ ( 1.0, 60 ), ( 1.5, 50 ) ] [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( step 1 0.25 [ tied RightHand 60, note LeftHand 50 ], 1.5 ) ]
                        |> .notes
                        |> Expect.equal 1
            ]
        , describe "when the cursor passes a step"
            [ test "reports the required keys that were not struck as missed" <|
                \_ ->
                    startBoth twoSteps
                        |> Engine.passed 1
                        |> Tuple.second
                        |> Expect.equal [ { step = 0, midis = [ 60 ] } ]
            , test "marks the missed notes on the step" <|
                \_ ->
                    startBoth twoSteps
                        |> Engine.passed 1
                        |> Tuple.first
                        |> Engine.marks 0
                        |> .missed
                        |> Expect.equal [ 60 ]
            , test "leaves open the window of an earlier step that has not yet closed" <|
                \_ ->
                    startBoth [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( step 1 0.25 [ note RightHand 62 ], 1.1 ) ]
                        |> Engine.passed 1
                        |> Tuple.second
                        |> Expect.equal []
            , test "moves the current step" <|
                \_ ->
                    startBoth twoSteps
                        |> Engine.passed 1
                        |> Tuple.first
                        |> Engine.currentStep
                        |> Maybe.map .index
                        |> Expect.equal (Just 1)
            , test "past the last step, finishes" <|
                \_ ->
                    startBoth twoSteps
                        |> Engine.passed 2
                        |> Tuple.first
                        |> Engine.isFinished
                        |> Expect.equal True
            ]
        , describe "when finished"
            [ test "counts the share of required notes played with the right pitch" <|
                \_ ->
                    summaryAfter [ ( 1.0, 60 ), ( 1.5, 61 ) ] twoSteps
                        |> .notes
                        |> Expect.within (Expect.Absolute 1.0e-9) 0.5
            , test "counts the share of correct notes played in time" <|
                \_ ->
                    summaryAfter [ ( 1.0, 60 ), ( 1.65, 62 ) ] twoSteps
                        |> .timing
                        |> Expect.equal (Just 0.5)
            , test "has no timing score when no note was correct" <|
                \_ ->
                    summaryAfter [ ( 1.0, 61 ) ] twoSteps
                        |> .timing
                        |> Expect.equal Nothing
            , test "counts a step at which a wrong key was struck as kept in flow" <|
                \_ ->
                    summaryAfter [ ( 1.0, 61 ), ( 1.5, 62 ) ] twoSteps
                        |> .flow
                        |> Expect.within (Expect.Absolute 1.0e-9) 1
            , test "counts a step at which nothing was struck as lost from flow" <|
                \_ ->
                    summaryAfter [ ( 1.0, 60 ) ] twoSteps
                        |> .flow
                        |> Expect.within (Expect.Absolute 1.0e-9) 0.5
            , test "counts the steps at which any key was struck" <|
                \_ ->
                    summaryAfter [ ( 1.0, 61 ) ] twoSteps
                        |> .stepsPlayed
                        |> Expect.equal 1
            , test "leaves rests out of every score" <|
                \_ ->
                    summaryAfter [ ( 1.0, 60 ) ] [ ( step 0 0 [ note RightHand 60 ], 1.0 ), ( rest 1 0.25, 1.5 ) ]
                        |> (\summary -> ( summary.notes, summary.timing, summary.flow ))
                        |> Expect.equal ( 1, Just 1, 1 )
            , test "scores 1 on the notes and flow shares when there is nothing to count" <|
                \_ ->
                    summaryAfter [] [ ( rest 0 0, 1.0 ) ]
                        |> (\summary -> ( summary.notes, summary.flow ))
                        |> Expect.equal ( 1, 1 )
            , test "lists every required note in step order with its outcome" <|
                \_ ->
                    summaryAfter [ ( 1.0, 64 ), ( 1.65, 62 ) ] [ ( step 0 0 (chord RightHand [ 60, 64 ]), 1.0 ), ( step 1 0.25 [ note RightHand 62 ], 1.5 ) ]
                        |> .perNote
                        |> Expect.equal
                            [ { stepIndex = 0, midi = 60, hand = RightHand, correct = False, inTime = False }
                            , { stepIndex = 0, midi = 64, hand = RightHand, correct = True, inTime = True }
                            , { stepIndex = 1, midi = 62, hand = RightHand, correct = True, inTime = False }
                            ]
            , test "scores only the chosen hands' notes" <|
                \_ ->
                    Engine.start (config LeftOnly) [ ( step 0 0 [ note RightHand 60, note LeftHand 48 ], 1.0 ) ]
                        |> strike [ ( 1.0, 48 ) ]
                        |> Engine.finish
                        |> .perNote
                        |> List.map .midi
                        |> Expect.equal [ 48 ]
            ]
        ]
