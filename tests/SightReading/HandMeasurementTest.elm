module SightReading.HandMeasurementTest exposing (suite)

import Expect
import Json.Decode as Decode
import List.Extra
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.HandMeasurement as HandMeasurement
import SightReading.Level exposing (HandFit)
import SightReading.Measured as Measured
import SightReading.Part as Part
import SightReading.Segment as Segment exposing (Segment)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.HandMeasurement, with what SightReading.Measured works out"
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
        , test "takes a part the segment marks as leading on as ending on a pickup" <|
            \_ ->
                measuredIn (\segment -> { segment | leadsOn = [ RightHand ] }) RightHand (List.repeat 4 tune)
                    |> Maybe.map .endsOnPickup
                    |> Expect.equal (Just True)
        , test "takes a part the segment marks as tied in as starting on a tail" <|
            \_ ->
                measuredIn (\segment -> { segment | tiedIn = [ RightHand ] }) RightHand (List.repeat 4 tune)
                    |> Maybe.map .startsOnTail
                    |> Expect.equal (Just True)
        , test "leaves a hand the segment does not mark as ending where it does" <|
            \_ ->
                measuredIn (\segment -> { segment | leadsOn = [ RightHand ] }) LeftHand (List.repeat 4 tune)
                    |> Maybe.map .endsOnPickup
                    |> Expect.equal (Just False)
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
    measuredIn identity hand bars


{-| Measures a hand of the first candidate of the bars after changing its segment.
-}
measuredIn : (Segment -> Segment) -> Hand -> List Bar -> Maybe HandFit
measuredIn change hand bars =
    let
        measures =
            measuresOf bars

        steps =
            stepsOf bars
    in
    Maybe.andThen (\segment -> Measured.handFit (change segment) Nothing hand (Measured.ofParts (List.filterMap Part.ofSteps (measureSteps steps))))
        (List.head (Segment.candidates [ 4 ] measures steps))


measureSteps : List Step -> List (List Step)
measureSteps steps =
    List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps
        |> List.map (\( first, rest ) -> first :: rest)
