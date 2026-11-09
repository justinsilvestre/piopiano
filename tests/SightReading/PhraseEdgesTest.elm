module SightReading.PhraseEdgesTest exposing (suite)

import Expect
import Fixtures exposing (inTime, lasting, note, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.PhraseEdges as PhraseEdges
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.PhraseEdges"
        [ describe "leadingRest"
            [ test "gives the rest before the hand's first note as a share of a measure" <|
                \_ ->
                    PhraseEdges.leadingRest False RightHand [ at 0 [ note LeftHand 48 ], at 0.75 [ note RightHand 60 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0.75
            , test "counts from the first full measure after a pickup" <|
                \_ ->
                    PhraseEdges.leadingRest True RightHand [ at 0.75 [ note RightHand 60 ], at 1 [ note RightHand 62 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0
            ]
        , describe "startsOnTail"
            [ test "tells that a long first note is followed by a beat of silence" <|
                \_ ->
                    PhraseEdges.startsOnTail False RightHand [ at 0 [ lasting 1 RightHand 60 ], at 1.5 [ note RightHand 64 ] ]
                        |> Expect.equal True
            , test "tells that a short first note is followed by a longer one after a short rest" <|
                \_ ->
                    PhraseEdges.startsOnTail False RightHand [ at 0 [ lasting 0.125 RightHand 64 ], at 0.25 [ lasting 0.5 RightHand 64 ] ]
                        |> Expect.equal True
            , test "takes short notes separated by short rests as a phrase" <|
                \_ ->
                    PhraseEdges.startsOnTail False RightHand [ at 0 [ lasting 0.125 RightHand 60 ], at 0.25 [ lasting 0.125 RightHand 64 ] ]
                        |> Expect.equal False
            , test "takes notes that follow each other as a phrase" <|
                \_ ->
                    PhraseEdges.startsOnTail False RightHand [ at 0 [ note RightHand 60 ], at 0.25 [ note RightHand 62 ] ]
                        |> Expect.equal False
            ]
        , describe "endsOnPickup"
            [ test "tells that short notes after a rest run up to the end" <|
                \_ ->
                    PhraseEdges.endsOnPickup RightHand (inThreeFour [ at 0 [ note RightHand 67 ], at 0.5 [ lasting 0.125 RightHand 69 ], at 0.625 [ lasting 0.125 RightHand 70 ] ])
                        |> Expect.equal True
            , test "tells that a short last note after a longer one leads on" <|
                \_ ->
                    PhraseEdges.endsOnPickup RightHand [ at 0 [ lasting 0.75 RightHand 64 ], at 0.75 [ note RightHand 67 ] ]
                        |> Expect.equal True
            , test "takes a long last note after shorter ones as an ending" <|
                \_ ->
                    PhraseEdges.endsOnPickup RightHand [ at 0 [ note RightHand 64 ], at 0.25 [ note RightHand 62 ], at 0.5 [ lasting 0.5 RightHand 60 ] ]
                        |> Expect.equal False
            , test "takes a long note after a rest as an ending" <|
                \_ ->
                    PhraseEdges.endsOnPickup RightHand [ at 0 [ note RightHand 64 ], at 0.5 [ lasting 0.5 RightHand 67 ] ]
                        |> Expect.equal False
            , test "takes a rest at the end as an ending" <|
                \_ ->
                    PhraseEdges.endsOnPickup RightHand [ at 0 [ note RightHand 64 ], at 0.5 [ note RightHand 67 ] ]
                        |> Expect.equal False
            ]
        , describe "endsMidRun"
            [ test "tells that eighth notes run up to the end" <|
                \_ ->
                    PhraseEdges.endsMidRun RightHand (eighths [ 60, 62, 64, 65, 67, 65, 64, 62 ])
                        |> Expect.equal True
            , test "takes a long last note as an ending" <|
                \_ ->
                    PhraseEdges.endsMidRun RightHand (List.take 6 (eighths [ 60, 62, 64, 65, 67, 65 ]) ++ [ at 0.75 [ note RightHand 60 ] ])
                        |> Expect.equal False
            ]
        ]


at : Float -> List Score.Step.Note -> Step
at timestamp =
    step (floor (timestamp * 4)) timestamp


inThreeFour : List Step -> List Step
inThreeFour =
    List.map (inTime 3 4)


eighths : List Int -> List Step
eighths midis =
    List.indexedMap (\position midi -> at (toFloat position * 0.125) [ lasting 0.125 RightHand midi ]) midis
