module Score.ScheduleTest exposing (suite)

import Expect
import Fixtures exposing (note, rest, step, tied)
import Score.Hand exposing (Hand(..), Hands(..))
import Score.KeySignature as KeySignature
import Score.Schedule as Schedule
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


{-| At 120 beats per minute a quarter note lasts half a second.
-}
quarterNotes : List Step
quarterNotes =
    [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note RightHand 62 ], step 2 0.5 [ note LeftHand 48 ] ]


suite : Test
suite =
    describe "Score.Schedule"
        [ describe "build"
            [ test "places steps at the written tempo" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 100 } quarterNotes
                        |> List.map .atSeconds
                        |> Expect.equal [ 0, 0.5, 1 ]
            , test "stretches time at a slower tempo" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 50 } quarterNotes
                        |> List.map .atSeconds
                        |> Expect.equal [ 0, 1, 2 ]
            , test "gives notes their written duration in seconds" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 100 } quarterNotes
                        |> List.concatMap .notes
                        |> List.map .durationSeconds
                        |> Expect.equal [ 0.5, 0.5, 0.5 ]
            , test "leaves out the other hand's notes" <|
                \_ ->
                    Schedule.build { hands = RightOnly, tempoPercent = 100 } quarterNotes
                        |> List.map (.notes >> List.length)
                        |> Expect.equal [ 1, 1, 0 ]
            , test "does not strike tied continuations again" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 100 } [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ tied RightHand 60 ] ]
                        |> List.map (.notes >> List.length)
                        |> Expect.equal [ 1, 0 ]
            , test "keeps rests as silent steps so the cursor still moves" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 100 } [ step 0 0 [ note RightHand 60 ], rest 1 0.25, step 2 0.5 [ note RightHand 62 ] ]
                        |> List.map .index
                        |> Expect.equal [ 0, 1, 2 ]
            , test "falls back to a default tempo when the score has none" <|
                \_ ->
                    Schedule.build { hands = Both, tempoPercent = 100 } [ { index = 0, measureIndex = 0, measureNumber = 1, timestamp = 0, measureStart = 0, beatLength = 0.25, bpm = 0, keySignature = KeySignature.none, notes = [ note RightHand 60 ] }, step 1 0.25 [] ]
                        |> List.map .atSeconds
                        |> Expect.equal [ 0, 0.5 ]
            ]
        , describe "metronome clicks"
            [ test "fall on every beat" <|
                \_ ->
                    Schedule.clicks { hands = Both, tempoPercent = 100 } quarterNotes
                        |> List.map .atSeconds
                        |> Expect.equal [ 0, 0.5, 1 ]
            , test "accent the first beat of the measure" <|
                \_ ->
                    Schedule.clicks { hands = Both, tempoPercent = 100 } quarterNotes
                        |> List.map .accented
                        |> Expect.equal [ True, False, False ]
            , test "fall on beats where no step begins" <|
                \_ ->
                    Schedule.clicks { hands = Both, tempoPercent = 100 } [ step 0 0 [ note RightHand 60 ], rest 1 0.5 ]
                        |> List.map .atSeconds
                        |> Expect.equal [ 0, 0.5, 1 ]
            , test "count beats from the start of the measure rather than of the run" <|
                \_ ->
                    Schedule.clicks { hands = Both, tempoPercent = 100 } [ step 2 0.5 [ note RightHand 60 ] ]
                        |> List.map .accented
                        |> Expect.equal [ False ]
            ]
        ]
