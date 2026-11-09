module SightReading.PhrasingTest exposing (suite)

import Expect
import Fixtures exposing (lasting, note, step)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Phrasing as Phrasing exposing (Tonality)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Phrasing"
        [ describe "restShare"
            [ test "gives the share of the measures in which the hand sounds nothing" <|
                \_ ->
                    Phrasing.restShare RightHand [ step 0 0 [ lasting 0.5 RightHand 60 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0.5
            , test "counts overlapping notes once" <|
                \_ ->
                    Phrasing.restShare RightHand [ step 0 0 [ lasting 0.5 RightHand 60, note RightHand 64 ], step 1 0.25 [ lasting 0.75 RightHand 67 ] ]
                        |> Expect.within (Expect.Absolute 1.0e-6) 0
            ]
        , describe "silentDownbeats"
            [ test "counts the measures whose downbeat the hand rests on" <|
                \_ ->
                    Phrasing.silentDownbeats False RightHand [ step 0 0 [ note LeftHand 48 ], step 1 0.25 [ note RightHand 60 ], step 4 1 [ note RightHand 62 ], step 8 2 [ note LeftHand 48 ] ]
                        |> Expect.equal 2
            , test "takes a note held over the barline as sounding on the downbeat" <|
                \_ ->
                    Phrasing.silentDownbeats False RightHand [ step 0 0.5 [ lasting 0.75 RightHand 60 ], step 4 1 [ note LeftHand 48 ] ]
                        |> Expect.equal 1
            , test "leaves out a pickup measure" <|
                \_ ->
                    Phrasing.silentDownbeats True RightHand [ step 0 0.75 [ note LeftHand 48 ], step 4 1 [ note RightHand 60 ] ]
                        |> Expect.equal 0
            ]
        , describe "endsOnChromatic"
            [ test "tells that the last note is outside the key" <|
                \_ ->
                    Phrasing.endsOnChromatic cMajor RightHand [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note RightHand 66 ] ]
                        |> Expect.equal True
            , test "takes the raised seventh as part of a minor key" <|
                \_ ->
                    Phrasing.endsOnChromatic aMinor RightHand [ step 0 0 [ note RightHand 68 ] ]
                        |> Expect.equal False
            , test "takes the raised seventh of the relative minor as part of the key when the mode is open" <|
                \_ ->
                    Phrasing.endsOnChromatic (Phrasing.tonalityOf Nothing 0) RightHand [ step 0 0 [ note RightHand 68 ] ]
                        |> Expect.equal False
            , test "takes a raised fourth as outside the key when the mode is open" <|
                \_ ->
                    Phrasing.endsOnChromatic (Phrasing.tonalityOf Nothing 0) RightHand [ step 0 0 [ note RightHand 66 ] ]
                        |> Expect.equal True
            , test "takes a note of the key as no chromatic ending" <|
                \_ ->
                    Phrasing.endsOnChromatic cMajor RightHand [ step 0 0 [ note RightHand 67 ] ]
                        |> Expect.equal False
            ]
        , describe "endsOnLeadingNote"
            [ test "tells that the lowest last note is the leading note" <|
                \_ ->
                    Phrasing.endsOnLeadingNote cMajor LeftHand [ step 0 0 [ note LeftHand 47, note LeftHand 55 ] ]
                        |> Expect.equal True
            , test "tells that the lowest last note is not the leading note" <|
                \_ ->
                    Phrasing.endsOnLeadingNote cMajor LeftHand [ step 0 0 [ note LeftHand 43, note LeftHand 59 ] ]
                        |> Expect.equal False
            ]
        ]


cMajor : Tonality
cMajor =
    Phrasing.tonalityOf (Just (Key.fromSignature Major 0)) 0


aMinor : Tonality
aMinor =
    Phrasing.tonalityOf (Just (Key.fromSignature Minor 0)) 0
