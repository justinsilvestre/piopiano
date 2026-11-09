module SightReading.HandTextureTest exposing (suite)

import Expect
import Fixtures exposing (lasting, note, step, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note)
import SightReading.HandTexture as HandTexture
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.HandTexture"
        [ describe "busiestHalfNote"
            [ test "counts the strikes within the busiest half note's length" <|
                \_ ->
                    HandTexture.busiestHalfNote [ RightHand ] (List.map (\position -> step position (toFloat position / 8) [ eighth RightHand 60 ]) (List.range 0 3) ++ [ step 3 0.5 [ note RightHand 60 ] ])
                        |> Expect.equal 4
            , test "slides across the barline" <|
                \_ ->
                    HandTexture.busiestHalfNote [ RightHand ] (List.map (\position -> step position (0.75 + toFloat position / 8) [ eighth RightHand 60 ]) (List.range 0 3))
                        |> Expect.equal 4
            , test "counts a chord as one strike" <|
                \_ ->
                    HandTexture.busiestHalfNote [ RightHand ] [ step 0 0 [ note RightHand 60, note RightHand 64 ] ]
                        |> Expect.equal 1
            , test "adds up the strikes of both hands" <|
                \_ ->
                    HandTexture.busiestHalfNote [ RightHand, LeftHand ] [ step 0 0 [ note RightHand 60, note LeftHand 48 ] ]
                        |> Expect.equal 2
            ]
        , describe "shortestValue"
            [ test "gives the shortest written value the hand strikes" <|
                \_ ->
                    HandTexture.shortestValue RightHand [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ valued ThirtySecond 0 RightHand 62 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0.03125
            ]
        , describe "offBeatAlone"
            [ test "counts a strike off the beat while the other hand is silent" <|
                \_ ->
                    HandTexture.offBeatAlone RightHand [ step 0 0 [ eighth LeftHand 48 ], step 1 0.125 [ eighth RightHand 60 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 1
            , test "does not count a strike off the beat while the other hand holds a note" <|
                \_ ->
                    HandTexture.offBeatAlone RightHand [ step 0 0 [ note LeftHand 48 ], step 1 0.125 [ eighth RightHand 60 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0
            , test "does not count a strike on the beat while the other hand is silent" <|
                \_ ->
                    HandTexture.offBeatAlone RightHand [ step 0 0 [ eighth LeftHand 48 ], step 1 0.25 [ eighth RightHand 60 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0
            ]
        , describe "movesWhileHolding"
            [ test "counts a strike while the hand holds an earlier note" <|
                \_ ->
                    HandTexture.movesWhileHolding RightHand [ step 0 0 [ lasting 0.5 RightHand 60 ], step 1 0.25 [ note RightHand 64 ] ]
                        |> Expect.equal 1
            , test "does not count notes struck together" <|
                \_ ->
                    HandTexture.movesWhileHolding RightHand [ step 0 0 [ note RightHand 60, note RightHand 64 ], step 1 0.25 [ note RightHand 65 ] ]
                        |> Expect.equal 0
            , test "does not count a note held in the other hand" <|
                \_ ->
                    HandTexture.movesWhileHolding RightHand [ step 0 0 [ lasting 0.5 LeftHand 48, note RightHand 60 ], step 1 0.25 [ note RightHand 64 ] ]
                        |> Expect.equal 0
            ]
        ]


eighth : Hand -> Int -> Note
eighth =
    valued Eighth 0
