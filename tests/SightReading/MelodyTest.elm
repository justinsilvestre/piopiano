module SightReading.MelodyTest exposing (suite)

import Expect
import Fixtures exposing (lasting, note, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.Melody as Melody
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Melody"
        [ describe "stepwiseShare"
            [ test "gives the share of moves that go by step" <|
                \_ ->
                    Melody.stepwiseShare RightHand (quarters RightHand [ 60, 62, 64, 67, 65 ])
                        |> Expect.within (Expect.Absolute 1.0e-6) 0.75
            , test "leaves repeated notes out" <|
                \_ ->
                    Melody.stepwiseShare RightHand (quarters RightHand [ 60, 60, 62, 62 ])
                        |> Expect.within (Expect.Absolute 1.0e-6) 1
            , test "follows the lowest notes of the left hand" <|
                \_ ->
                    Melody.stepwiseShare LeftHand [ step 0 0 [ note LeftHand 48, note LeftHand 55 ], step 1 0.25 [ note LeftHand 50, note LeftHand 59 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 1
            , test "takes a figure around a pedal note as leaping" <|
                \_ ->
                    Melody.stepwiseShare LeftHand (quarters LeftHand [ 53, 57, 55, 57, 53, 57 ])
                        |> Expect.within (Expect.Absolute 1.0e-6) 0.4
            ]
        , describe "commonestFigure"
            [ test "counts the measures that play one figure moved to other pitches" <|
                \_ ->
                    Melody.commonestFigure LeftHand (quarters LeftHand [ 53, 57, 60, 57, 55, 58, 62, 58, 53, 57, 60, 57, 48, 52, 55, 52 ])
                        |> Expect.equal 4
            , test "tells figures with different rhythms apart" <|
                \_ ->
                    Melody.commonestFigure RightHand (quarters RightHand [ 60, 62, 64, 65 ] ++ [ step 4 1 [ lasting 0.5 RightHand 62 ], step 6 1.5 [ lasting 0.5 RightHand 64 ] ])
                        |> Expect.equal 1
            ]
        , describe "melodyHand"
            [ test "takes the left hand to carry the melody when it moves by step under a right-hand figure" <|
                \_ ->
                    Melody.melodyHand (hand 0.1 4) (hand 0.8 4)
                        |> Expect.equal LeftHand
            , test "takes the right hand to carry the melody when both hands move by step" <|
                \_ ->
                    Melody.melodyHand (hand 0.8 4) (hand 0.8 4)
                        |> Expect.equal RightHand
            , test "takes a right hand that leaps now and then to carry the melody" <|
                \_ ->
                    Melody.melodyHand (hand 0.3 4) (hand 0.8 4)
                        |> Expect.equal RightHand
            , test "takes the right hand to carry the melody when it holds a note while the left hand moves" <|
                \_ ->
                    Melody.melodyHand (hand 0 0.5) (hand 0.8 3)
                        |> Expect.equal RightHand
            ]
        , describe "handsToReadAlone"
            [ test "gives only the right hand over a bass line" <|
                \_ ->
                    Melody.handsToReadAlone (hand 0.8 4) (hand 0.3 2)
                        |> Expect.equal [ RightHand ]
            , test "gives both hands when the left hand plays a tune of its own under a moving melody" <|
                \_ ->
                    Melody.handsToReadAlone (hand 0.8 4) (hand 0.9 3)
                        |> Expect.equal [ RightHand, LeftHand ]
            , test "gives only the right hand when it holds notes while the left hand moves by step" <|
                \_ ->
                    Melody.handsToReadAlone (hand 0.8 1) (hand 0.9 3)
                        |> Expect.equal [ RightHand ]
            , test "gives only the left hand under a right-hand figure" <|
                \_ ->
                    Melody.handsToReadAlone (hand 0.1 4) (hand 0.9 3)
                        |> Expect.equal [ LeftHand ]
            ]
        ]


{-| Quarter notes for one hand, four to a measure.
-}
quarters : Hand -> List Int -> List Step
quarters given midis =
    List.indexedMap (\position midi -> step position (toFloat position * 0.25) [ note given midi ]) midis


hand : Float -> Float -> { stepwiseShare : Float, notesPerMeasure : Float }
hand stepwiseShare notesPerMeasure =
    { stepwiseShare = stepwiseShare, notesPerMeasure = notesPerMeasure }
