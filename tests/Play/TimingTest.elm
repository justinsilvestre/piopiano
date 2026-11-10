module Play.TimingTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Play.Timing as Timing
import Score.Hand exposing (Hand(..), Hands(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


{-| Quarter notes at 120 beats per minute, so that each lasts half a second, with one note in each hand at the start.
-}
quarterNotes : List Step
quarterNotes =
    [ step 0 0 [ note RightHand 60, note LeftHand 48 ], step 1 0.25 [ note RightHand 62 ], step 2 0.5 [ note RightHand 64 ] ]


fourFour : { beats : Int, beatType : Int }
fourFour =
    { beats = 4, beatType = 4 }


suite : Test
suite =
    describe "Play.Timing"
        [ planSuite
        , beatSuite
        ]


beatSuite : Test
beatSuite =
    describe "beat"
        [ test "lasts as long as the first step's beat at its tempo" <|
            \_ ->
                Timing.beat { hands = Both, tempoPercent = 100 } quarterNotes
                    |> Maybe.map .seconds
                    |> Expect.equal (Just 0.5)
        , test "stretches at a slower tempo" <|
            \_ ->
                Timing.beat { hands = Both, tempoPercent = 50 } quarterNotes
                    |> Maybe.map .seconds
                    |> Expect.equal (Just 1)
        , test "counts the beats in a measure of the first step's time signature" <|
            \_ ->
                Timing.beat { hands = Both, tempoPercent = 100 } quarterNotes
                    |> Maybe.map .perMeasure
                    |> Expect.equal (Just 4)
        , test "counts dotted beats in compound meters" <|
            \_ ->
                Timing.beat { hands = Both, tempoPercent = 100 } (List.map (\s -> { s | beatLength = 0.375, timeSignature = { beats = 6, beatType = 8 } }) quarterNotes)
                    |> Maybe.map .perMeasure
                    |> Expect.equal (Just 2)
        , test "is missing for no steps" <|
            \_ ->
                Timing.beat { hands = Both, tempoPercent = 100 } []
                    |> Expect.equal Nothing
        ]


planSuite : Test
planSuite =
    describe "plan"
        [ describe "count-in"
            [ test "lasts one measure at the first step's tempo" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).countInSeconds
                        |> Expect.within (Expect.Absolute 1.0e-9) 2
            , test "stretches at a slower tempo" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 50 } quarterNotes).countInSeconds
                        |> Expect.within (Expect.Absolute 1.0e-9) 4
            , test "clicks once on each beat with the first accented" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).countInClicks
                        |> Expect.equal [ { atSeconds = 0, accented = True }, { atSeconds = 0.5, accented = False }, { atSeconds = 1, accented = False }, { atSeconds = 1.5, accented = False } ]
            , test "counts dotted beats in compound meters" <|
                \_ ->
                    (Timing.plan { beats = 6, beatType = 8 } { hands = Both, tempoPercent = 100 } (List.map (\s -> { s | beatLength = 0.375 }) quarterNotes)).countInClicks
                        |> List.length
                        |> Expect.equal 2
            , test "is empty for no steps" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } []).countInClicks
                        |> Expect.equal []
            ]
        , describe "due times"
            [ test "follow the count-in" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).dueTimes
                        |> Expect.equal [ 2, 2.5, 3 ]
            ]
        , describe "piece clicks"
            [ test "follow the count-in" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).pieceClicks
                        |> List.map .atSeconds
                        |> Expect.equal [ 2, 2.5, 3 ]
            ]
        , describe "accompaniment"
            [ test "carries every step, then a closing step with an index of its own" <|
                \_ ->
                    (Timing.plan fourFour { hands = RightOnly, tempoPercent = 100 } quarterNotes).accompaniment
                        |> List.map .index
                        |> Expect.equal [ 0, 1, 2, 3 ]
            , test "lasts until the last step's match window has closed" <|
                \_ ->
                    let
                        planned =
                            Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes

                        lastScheduled =
                            planned.accompaniment |> List.map .atSeconds |> List.maximum |> Maybe.withDefault 0

                        lastDue =
                            planned.dueTimes |> List.maximum |> Maybe.withDefault 0
                    in
                    (lastScheduled - lastDue)
                        |> Expect.atLeast (planned.config.matchWindow - 1.0e-9)
            , test "has no closing step when there are no steps" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } []).accompaniment
                        |> Expect.equal []
            , test "carries only the notes of the hand the user is not playing" <|
                \_ ->
                    (Timing.plan fourFour { hands = RightOnly, tempoPercent = 100 } quarterNotes).accompaniment
                        |> List.concatMap .notes
                        |> List.map .midi
                        |> Expect.equal [ 48 ]
            , test "carries no notes when the user plays both hands" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).accompaniment
                        |> List.concatMap .notes
                        |> Expect.equal []
            ]
        , describe "engine settings"
            [ test "allow half a beat to match a step" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).config.matchWindow
                        |> Expect.within (Expect.Absolute 1.0e-9) 0.25
            , test "allow a quarter of a beat to be in time" <|
                \_ ->
                    (Timing.plan fourFour { hands = Both, tempoPercent = 100 } quarterNotes).config.timingTolerance
                        |> Expect.within (Expect.Absolute 1.0e-9) 0.125
            , test "allow a chosen fraction of a beat to be in time" <|
                \_ ->
                    (Timing.planWithTolerance 0.5 fourFour { hands = Both, tempoPercent = 100 } quarterNotes).config.timingTolerance
                        |> Expect.within (Expect.Absolute 1.0e-9) 0.25
            , test "score the hands the user plays" <|
                \_ ->
                    (Timing.plan fourFour { hands = LeftOnly, tempoPercent = 100 } quarterNotes).config.hands
                        |> Expect.equal LeftOnly
            ]
        ]
