module Practice.EngineTest exposing (suite)

import Expect
import Fixtures exposing (chord, lasting, note, rest, step, tied)
import Practice.Engine as Engine exposing (Event(..), Timing(..))
import Score.Hand exposing (Hand(..), Hands(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)
import Time


twoSteps : List Step
twoSteps =
    [ step 0 0 [ note RightHand 60, note LeftHand 48 ]
    , step 1 0.25 [ note RightHand 62 ]
    ]


{-| One step with a right-hand chord.
-}
handChord : List Step
handChord =
    [ step 0 0 (chord RightHand [ 60, 64 ]) ]


{-| A right-hand half note held over a second left-hand quarter note.
-}
heldOver : List Step
heldOver =
    [ step 0 0 [ lasting 0.5 RightHand 60, note LeftHand 48 ]
    , step 1 0.25 [ note LeftHand 50 ]
    ]


{-| The engine waiting at the second step of `heldOver`, the right hand's note still sounding.
-}
atHeldOverSecondStep : Engine.Engine
atHeldOverSecondStep =
    Engine.start Both heldOver
        |> Engine.noteOn Untimed 60
        |> Tuple.first
        |> Engine.noteOn Untimed 48
        |> Tuple.first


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
            , test "has no accuracy yet" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.accuracy
                        |> Expect.equal Nothing
            ]
        , describe "when the right key is played"
            [ test "advances to the next step" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 1, passed = List.take 1 twoSteps })
            , test "finishes after the last step" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.noteOn Untimed 62
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 2, hands = RightOnly })
            , test "reports a chord in progress until every key is down" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            , test "completes a chord regardless of key order" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 48
                        |> Tuple.first
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 1, passed = List.take 1 twoSteps })
            , test "passes over intervening rests in one advance" <|
                \_ ->
                    Engine.start Both [ step 0 0 (chord RightHand [ 60 ]), rest 1 0.25, rest 2 0.5, step 3 0.75 (chord RightHand [ 62 ]) ]
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal (Advanced { from = 0, to = 3, passed = [ step 0 0 (chord RightHand [ 60 ]), rest 1 0.25, rest 2 0.5 ] })
            ]
        , describe "when a wrong key is played"
            [ test "reports the wrong note" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.second
                        |> Expect.equal (WrongNote 61)
            , test "does not advance" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.pendingMidis
                        |> Expect.equal [ 48, 60 ]
            , test "lowers the accuracy" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.accuracy
                        |> Expect.equal (Just 0.5)
            , test "ignores a repeated correct key within a chord" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            ]
        , describe "when chord keys are timed"
            [ test "completes a chord whose keys arrive close together" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOn (at 150) 64
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 1, hands = RightOnly })
            , test "completes a chord whose first key is held however long before the rest" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOn (at 5000) 64
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 1, hands = RightOnly })
            , test "completes a chord whose first key was let go just before the rest" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.noteOn (at 200) 64
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 1, hands = RightOnly })
            , test "does not complete a chord whose first key was let go long before the rest" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.noteOn (at 500) 64
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            , test "waits again for a key let go too long before the rest" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.noteOn (at 500) 64
                        |> Tuple.first
                        |> Engine.pendingMidis
                        |> Expect.equal [ 60 ]
            , test "keeps a held key however long ago it was struck" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.expire (Time.millisToPosix 5000)
                        |> Engine.playedMidis
                        |> Expect.equal [ 60 ]
            , test "forgets a key once the window has passed after it was let go" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.expire (Time.millisToPosix 500)
                        |> Engine.playedMidis
                        |> Expect.equal []
            , test "keeps a key let go within the window" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 400) 60
                        |> Engine.expire (Time.millisToPosix 500)
                        |> Engine.playedMidis
                        |> Expect.equal [ 60 ]
            , test "keeps untimed keys however long ago they were played" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.expire (Time.millisToPosix 500)
                        |> Engine.playedMidis
                        |> Expect.equal [ 60 ]
            , test "keeps untimed keys after they are let go" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.noteOff (at 0) 60
                        |> Engine.expire (Time.millisToPosix 500)
                        |> Engine.playedMidis
                        |> Expect.equal [ 60 ]
            , test "requires the notes of both hands at a step to be played together" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.noteOn (at 500) 48
                        |> Tuple.second
                        |> Expect.equal ChordInProgress
            , test "counts a replayed chord key as correct only once" <|
                \_ ->
                    Engine.start RightOnly handChord
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.noteOn (at 0) 60
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 60
                        |> Engine.noteOn (at 500) 64
                        |> Tuple.first
                        |> Engine.noteOn (at 550) 60
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 2 / 3, wrongCount = 1, stepsCompleted = 1, hands = RightOnly })
            ]
        , describe "when the user struggles with a step"
            [ test "offers no hint after a single wrong note" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.hints []
                        |> Expect.equal []
            , test "offers a hint for the hand whose keys the wrong notes were nearest" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.hints []
                        |> Expect.equal [ { hand = LeftHand, midis = [ 48 ], held = [] } ]
            , test "shows the keys held near that hand on its hint" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.hints [ 46 ]
                        |> List.map .held
                        |> Expect.equal [ [ 46 ] ]
            , test "leaves the keys held for the other hand off a hand's hint" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.hints [ 60, 46 ]
                        |> Expect.equal [ { hand = LeftHand, midis = [ 48 ], held = [ 46 ] } ]
            , test "shows a held key only on the hint of the hand it lies nearest to" <|
                \_ ->
                    Engine.start Both [ step 0 0 (chord LeftHand [ 55, 60, 62 ] ++ chord RightHand [ 65, 74 ]) ]
                        |> Engine.noteOn Untimed 66
                        |> Tuple.first
                        |> Engine.noteOn Untimed 64
                        |> Tuple.first
                        |> Engine.noteOn Untimed 59
                        |> Tuple.first
                        |> Engine.noteOn Untimed 58
                        |> Tuple.first
                        |> Engine.hints [ 59 ]
                        |> List.map (\hint -> ( hint.hand, hint.held ))
                        |> Expect.equal [ ( RightHand, [] ), ( LeftHand, [ 59 ] ) ]
            , test "offers a hint for each hand that struggles" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.noteOn Untimed 63
                        |> Tuple.first
                        |> Engine.hints []
                        |> List.map .hand
                        |> Expect.equal [ RightHand, LeftHand ]
            , test "does not combine wrong notes near different hands" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.hints []
                        |> Expect.equal []
            , test "keeps a hand's hint hidden while that hand holds its keys" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.noteOn (at 0) 48
                        |> Tuple.first
                        |> Engine.expire (Time.millisToPosix 5000)
                        |> Engine.hints []
                        |> Expect.equal []
            , test "shows a hand's hint again after that hand's keys were let go too long ago" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.noteOn (at 0) 48
                        |> Tuple.first
                        |> Engine.noteOff (at 50) 48
                        |> Engine.expire (Time.millisToPosix 500)
                        |> Engine.hints []
                        |> List.map .hand
                        |> Expect.equal [ LeftHand ]
            , test "drops the hints once the wrong notes are forgotten" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.noteOn Untimed 63
                        |> Tuple.first
                        |> Engine.forgetWrongNotes
                        |> Engine.hints []
                        |> Expect.equal []
            , test "needs as many wrong notes as before to offer a hint again after forgetting" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.noteOn Untimed 63
                        |> Tuple.first
                        |> Engine.forgetWrongNotes
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.hints []
                        |> Expect.equal []
            , test "keeps counting forgotten wrong notes against the accuracy" <|
                \_ ->
                    Engine.start RightOnly twoSteps
                        |> Engine.noteOn Untimed 61
                        |> Tuple.first
                        |> Engine.forgetWrongNotes
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.accuracy
                        |> Expect.equal (Just 0.5)
            , test "drops a hand's hint once that hand has played its keys" <|
                \_ ->
                    Engine.start Both twoSteps
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.noteOn Untimed 46
                        |> Tuple.first
                        |> Engine.noteOn Untimed 48
                        |> Tuple.first
                        |> Engine.hints []
                        |> Expect.equal []
            ]
        , describe "when a note from an earlier step is still sounding"
            [ test "does not count a note from later in the score, reached again after a repeat" <|
                \_ ->
                    Engine.start Both
                        [ step 0 0 [ note RightHand 60 ]
                        , step 1 0.25 [ lasting 1 RightHand 64 ]
                        , step 2 0 [ note LeftHand 48 ]
                        ]
                        |> Engine.jumpTo 2
                        |> Engine.noteOn Untimed 64
                        |> Tuple.second
                        |> Expect.equal (WrongNote 64)
            , test "ignores that key being struck again" <|
                \_ ->
                    atHeldOverSecondStep
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal Ignored
            , test "does not count striking it again against the accuracy" <|
                \_ ->
                    atHeldOverSecondStep
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.accuracy
                        |> Expect.equal (Just 1)
            , test "leaves that key off the hints" <|
                \_ ->
                    atHeldOverSecondStep
                        |> Engine.noteOn Untimed 49
                        |> Tuple.first
                        |> Engine.noteOn Untimed 47
                        |> Tuple.first
                        |> Engine.hints [ 60, 47 ]
                        |> Expect.equal [ { hand = LeftHand, midis = [ 50 ], held = [ 47 ] } ]
            , test "still requires it when the step strikes it anew" <|
                \_ ->
                    Engine.start Both [ step 0 0 [ lasting 0.5 RightHand 60 ], step 1 0.25 [ note RightHand 60 ] ]
                        |> Engine.noteOn Untimed 60
                        |> Tuple.first
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal (Finished { accuracy = 1, wrongCount = 0, stepsCompleted = 2, hands = Both })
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
                        |> Engine.noteOn Untimed 48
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
                        |> Engine.noteOn Untimed 60
                        |> Tuple.second
                        |> Expect.equal Ignored
            ]
        ]


at : Int -> Timing
at millis =
    Timed (Time.millisToPosix millis)
