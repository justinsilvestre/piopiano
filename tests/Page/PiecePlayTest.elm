module Page.PiecePlayTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Page.PiecePlay as PiecePlay
import Play.Engine as Engine
import Practice.Engine exposing (Timing(..))
import Score.Hand exposing (Hand(..), Hands(..))
import Score.Step exposing (Step)
import Settings exposing (SoundOutput(..))
import Test exposing (Test, describe, test)
import Time


{-| Quarter notes at 120 beats per minute in 4/4, so that the count-in lasts two seconds and each step half a second.
The steps are due 2, 2.5, and 3 seconds after the playback origin.
-}
quarterNotes : List Step
quarterNotes =
    [ step 0 0 [ note RightHand 60, note LeftHand 48 ], step 1 0.25 [ note RightHand 62 ], step 2 0.5 [ note RightHand 64 ] ]


{-| The wall-clock time of the playback origin, in milliseconds.
-}
originMs : Int
originMs =
    10000


{-| A run of the fixture steps whose playback origin has been reported, after the given events.
-}
runAfter : (PiecePlay.Run -> PiecePlay.Run) -> Maybe PiecePlay.Run
runAfter events =
    PiecePlay.start { hands = Both, tempoPercent = 100, metronome = False, output = BuiltInSynth, now = Time.millisToPosix 0 } quarterNotes
        |> Maybe.map (Tuple.first >> PiecePlay.withOrigin (toFloat originMs) >> events)


{-| A key struck the given number of seconds after the playback origin.
-}
at : Float -> Int -> PiecePlay.Run -> PiecePlay.Run
at seconds =
    PiecePlay.strike (Timed (Time.millisToPosix (originMs + round (seconds * 1000))))


{-| Reaches each step in turn and strikes its notes the given number of seconds after it was due.
-}
playedWithDelay : Float -> PiecePlay.Run -> PiecePlay.Run
playedWithDelay delay run =
    run
        |> PiecePlay.reach 0
        |> at (2 + delay) 60
        |> at (2 + delay) 48
        |> PiecePlay.reach 1
        |> at (2.5 + delay) 62
        |> PiecePlay.reach 2
        |> at (3 + delay) 64


{-| Finishes the run after the given events and takes one of its scores, or -1 when the run did not start.
-}
scoreAfter : (Engine.Summary -> Float) -> (PiecePlay.Run -> PiecePlay.Run) -> Float
scoreAfter score events =
    runAfter events |> Maybe.map (PiecePlay.finish >> score) |> Maybe.withDefault -1


{-| The timing score, or -1 when there is none.
-}
timingScore : Engine.Summary -> Float
timingScore summary =
    Maybe.withDefault -1 summary.timing


suite : Test
suite =
    describe "Page.PiecePlay"
        [ describe "finish"
            [ describe "when every note is struck when due"
                [ test "reports every note correct" <|
                    \_ -> scoreAfter .notes (playedWithDelay 0) |> Expect.within (Expect.Absolute 1.0e-9) 1
                , test "reports every note in time" <|
                    \_ -> scoreAfter timingScore (playedWithDelay 0) |> Expect.within (Expect.Absolute 1.0e-9) 1
                , test "reports an unbroken flow" <|
                    \_ -> scoreAfter .flow (playedWithDelay 0) |> Expect.within (Expect.Absolute 1.0e-9) 1
                ]
            , describe "when every note is struck a fifth of a second late"
                [ test "still reports every note correct" <|
                    \_ -> scoreAfter .notes (playedWithDelay 0.2) |> Expect.within (Expect.Absolute 1.0e-9) 1
                , test "reports no note in time" <|
                    \_ -> scoreAfter timingScore (playedWithDelay 0.2) |> Expect.within (Expect.Absolute 1.0e-9) 0
                ]
            , test "reports a broken flow when a step gets no key at all" <|
                \_ ->
                    scoreAfter .flow (PiecePlay.reach 0 >> at 2 60 >> at 2 48 >> PiecePlay.reach 1 >> PiecePlay.reach 2 >> at 3 64)
                        |> Expect.within (Expect.Absolute 1.0e-9) (2 / 3)
            , test "counts a key struck without a time at the current step's due time" <|
                \_ ->
                    scoreAfter timingScore
                        (PiecePlay.reach 0
                            >> PiecePlay.strike Untimed 60
                            >> PiecePlay.strike Untimed 48
                            >> PiecePlay.reach 1
                            >> PiecePlay.strike Untimed 62
                            >> PiecePlay.reach 2
                            >> PiecePlay.strike Untimed 64
                        )
                        |> Expect.within (Expect.Absolute 1.0e-9) 1
            ]
        , describe "earlierMarks"
            [ test "lists the steps the cursor has passed" <|
                \_ ->
                    runAfter (playedWithDelay 0)
                        |> Maybe.map (PiecePlay.earlierMarks >> List.map .index)
                        |> Expect.equal (Just [ 0, 1 ])
            , test "marks the notes struck at a passed step" <|
                \_ ->
                    runAfter (playedWithDelay 0)
                        |> Maybe.andThen (PiecePlay.earlierMarks >> List.head)
                        |> Maybe.map (.marks >> .correct >> List.sort)
                        |> Expect.equal (Just [ 48, 60 ])
            , test "is unchanged by an index that belongs to no step" <|
                \_ ->
                    runAfter (playedWithDelay 0 >> PiecePlay.reach 3)
                        |> Maybe.map (PiecePlay.earlierMarks >> List.map .index)
                        |> Expect.equal (Just [ 0, 1 ])
            ]
        , describe "closed"
            [ test "marks as missed the notes of the last step reached, which nothing was struck for" <|
                \_ ->
                    runAfter (PiecePlay.reach 0 >> PiecePlay.reach 1 >> PiecePlay.reach 2)
                        |> Maybe.map (PiecePlay.closed >> PiecePlay.marks >> .missed)
                        |> Expect.equal (Just [ 64 ])
            , test "leaves the last step's marks open before it is closed" <|
                \_ ->
                    runAfter (PiecePlay.reach 0 >> PiecePlay.reach 1 >> PiecePlay.reach 2)
                        |> Maybe.map (PiecePlay.marks >> .missed)
                        |> Expect.equal (Just [])
            ]
        , describe "cursorIndex"
            [ test "is nothing during the count-in" <|
                \_ ->
                    runAfter identity
                        |> Maybe.map PiecePlay.cursorIndex
                        |> Expect.equal (Just Nothing)
            , test "stays on the last step when an index that belongs to no step is reached" <|
                \_ ->
                    runAfter (playedWithDelay 0 >> PiecePlay.reach 3)
                        |> Maybe.map PiecePlay.cursorIndex
                        |> Expect.equal (Just (Just 2))
            ]
        , clicksSuite
        ]


clicksSuite : Test
clicksSuite =
    describe "clicks"
        [ test "with the metronome off, gives only the count-in" <|
            \_ ->
                runAfter identity
                    |> Maybe.map (PiecePlay.clicks False >> List.length)
                    |> Expect.equal (Just 4)
        , test "with the metronome on, also clicks during the piece" <|
            \_ ->
                runAfter identity
                    |> Maybe.map (PiecePlay.clicks True >> List.length)
                    |> Maybe.withDefault 0
                    |> Expect.greaterThan 4
        ]
