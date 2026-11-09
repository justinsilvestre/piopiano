module SightReading.HandMeasurementTest exposing (suite)

import Expect
import Json.Decode as Decode
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf)
import Score.Hand exposing (Hand(..))
import SightReading.HandMeasurement as HandMeasurement
import SightReading.Level exposing (HandFit)
import SightReading.Segment as Segment
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.HandMeasurement.measure"
        [ test "takes the range of the hand's notes as its span" <|
            \_ ->
                measured RightHand (List.repeat 4 tune)
                    |> Maybe.map .span
                    |> Expect.equal (Just 7)
        , test "takes the longest leap within the hand alone" <|
            \_ ->
                measured LeftHand (List.repeat 4 tune)
                    |> Maybe.map .longestLeap
                    |> Expect.equal (Just 12)
        , test "gives the hand its share of the notes per measure" <|
            \_ ->
                measured LeftHand (List.repeat 4 tune)
                    |> Maybe.map .notesPerMeasure
                    |> Expect.equal (Just 2)
        , test "counts the different pitches the hand plays" <|
            \_ ->
                measured RightHand (List.repeat 4 tune)
                    |> Maybe.map .distinctPitches
                    |> Expect.equal (Just 4)
        , test "counts the measures that repeat an earlier one" <|
            \_ ->
                measured RightHand (List.repeat 4 tune)
                    |> Maybe.map .repeatedMeasures
                    |> Expect.equal (Just 3)
        , test "counts no repeats when every measure differs" <|
            \_ ->
                measured RightHand (List.map (\offset -> chords [ ( ( 0, 4 ), [ 60 + offset ], [ 48 ] ) ]) [ 0, 2, 4, 5 ])
                    |> Maybe.map .repeatedMeasures
                    |> Expect.equal (Just 0)
        , test "gives nothing for a hand that does not play" <|
            \_ ->
                measured LeftHand (List.repeat 4 (chords [ ( ( 0, 4 ), [ 60 ], [] ) ]))
                    |> Expect.equal Nothing
        , test "decodes what it encodes" <|
            \_ ->
                measured RightHand (List.repeat 4 tune)
                    |> Maybe.map (HandMeasurement.encode >> Decode.decodeValue HandMeasurement.decoder >> Result.toMaybe)
                    |> Expect.equal (Just (measured RightHand (List.repeat 4 tune)))
        ]


tune : Bar
tune =
    chords [ ( ( 0, 1 ), [ 60 ], [ 48 ] ), ( ( 1, 1 ), [ 62 ], [] ), ( ( 2, 1 ), [ 64 ], [ 36 ] ), ( ( 3, 1 ), [ 67 ], [] ) ]


measured : Hand -> List Bar -> Maybe HandFit
measured hand bars =
    let
        measures =
            measuresOf bars

        steps =
            stepsOf bars
    in
    Segment.candidates [ 4 ] measures steps
        |> List.head
        |> Maybe.andThen (\segment -> HandMeasurement.measure segment Nothing hand steps)
