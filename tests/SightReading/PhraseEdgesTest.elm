module SightReading.PhraseEdgesTest exposing (suite)

import Expect
import Fixtures exposing (inTime, lasting, note, step, tied)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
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
        , describe "opensTiedIn"
            [ test "tells that the hand's first note is held over from before" <|
                \_ ->
                    PhraseEdges.opensTiedIn RightHand [ at 0 [ tied RightHand 60 ], at 0.25 [ note RightHand 62 ] ]
                        |> Expect.equal True
            , test "takes a struck first note as a start" <|
                \_ ->
                    PhraseEdges.opensTiedIn RightHand [ at 0 [ note RightHand 60 ], at 0.25 [ note RightHand 62 ] ]
                        |> Expect.equal False
            , test "leaves out a note the other hand holds over" <|
                \_ ->
                    PhraseEdges.opensTiedIn RightHand [ at 0 [ tied LeftHand 48, note RightHand 60 ] ]
                        |> Expect.equal False
            ]
        , describe "leadsOn"
            [ test "tells that a line after the downbeat runs on by step into the hand's next measure" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand (endingOn 67) [ at 1 [ note RightHand 69 ] ]
                        |> Expect.equal True
            , test "takes a note the line leaves by a leap as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand (endingOn 67) [ at 1 [ note RightHand 72 ] ]
                        |> Expect.equal False
            , test "takes a note the line turns back from as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand (endingOn 67) [ at 1 [ note RightHand 65 ] ]
                        |> Expect.equal False
            , test "takes such a note as an ending when the hand rests after it" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand (endingOn 67) [ at 1 [ note LeftHand 48 ] ]
                        |> Expect.equal False
            , test "takes the tonic as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 0.5 RightHand 69 ], at 0.5 [ note RightHand 71 ], at 0.75 [ note RightHand 72 ] ] [ at 1 [ note RightHand 74 ] ]
                        |> Expect.equal False
            , test "takes a note struck on the downbeat as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 67 ] ] [ at 1 [ note RightHand 69 ] ]
                        |> Expect.equal False
            , test "tells that a dynamic begins in the last measure" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 64 ], markingDynamic (at 1 [ lasting 1 RightHand 60 ]) ] []
                        |> Expect.equal True
            , test "takes a dynamic in a last measure that ends with a rest as no sign" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 64 ], markingDynamic (at 1 [ lasting 0.5 RightHand 60 ]) ] []
                        |> Expect.equal False
            , test "takes a dynamic in an earlier measure as no sign" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ markingDynamic (at 0 [ lasting 1 RightHand 64 ]), at 1 [ lasting 1 RightHand 60 ] ] []
                        |> Expect.equal False
            , test "tells that the line holds one note through the measure before last and then sets off again" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 71 ], at 1 [ note RightHand 72 ], at 1.25 [ note RightHand 72 ], at 1.5 [ lasting 0.5 RightHand 72 ] ] []
                        |> Expect.equal True
            , test "takes a note held through the last measure after another as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 71 ], at 1 [ lasting 1 RightHand 72 ] ] []
                        |> Expect.equal False
            , test "takes a last note struck on the downbeat and tied past the end as an ending" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 1 RightHand 64 ], at 1 [ lasting 2 RightHand 67 ] ] []
                        |> Expect.equal False
            , test "tells that a last note struck after the downbeat is tied past the end" <|
                \_ ->
                    PhraseEdges.leadsOn cMajor RightHand [ at 0 [ lasting 0.5 RightHand 60 ], at 0.5 [ lasting 1 RightHand 67 ] ] []
                        |> Expect.equal True
            ]
        ]


cMajor : Maybe Key.Key
cMajor =
    Just (Key.fromSignature Major 0)


{-| A measure of 4/4 whose last two quarter notes rise from F to the given note.
-}
endingOn : Int -> List Step
endingOn midi =
    [ at 0 [ lasting 0.5 RightHand 64 ], at 0.5 [ note RightHand 65 ], at 0.75 [ note RightHand midi ] ]


markingDynamic : Step -> Step
markingDynamic given =
    { given | marksDynamic = True }


at : Float -> List Score.Step.Note -> Step
at timestamp =
    step (floor (timestamp * 4)) timestamp


inThreeFour : List Step -> List Step
inThreeFour =
    List.map (inTime 3 4)


eighths : List Int -> List Step
eighths midis =
    List.indexedMap (\position midi -> at (toFloat position * 0.125) [ lasting 0.125 RightHand midi ]) midis
