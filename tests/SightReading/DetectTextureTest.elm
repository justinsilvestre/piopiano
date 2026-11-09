module SightReading.DetectTextureTest exposing (suite)

import Expect
import Fixtures exposing (chord, note, step)
import MeasureFixtures exposing (asPickup, bar, chords, stepsOf)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Step)
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.DetectTexture, through Pattern.covers"
        [ handsTests
        , chordTests
        , pickupTests
        , clefTests
        ]


handsTests : Test
handsTests =
    describe "hands patterns"
        [ test "hands-in-turn covers every note when the hands take turns by measure" <|
            \_ ->
                Pattern.covers "hands-in-turn" (stepsOf [ bar [ ( 0, [ 60 ] ), ( 1, [ 62 ] ) ], chords [ ( ( 0, 4 ), [], [ 48 ] ) ] ])
                    |> Expect.equal [ ref 0 60, ref 1 62, ref 2 48 ]
        , test "hands-in-turn covers nothing when one hand plays throughout" <|
            \_ ->
                Pattern.covers "hands-in-turn" (stepsOf [ bar [ ( 0, [ 60 ] ) ], bar [ ( 0, [ 62 ] ) ] ])
                    |> Expect.equal []
        , test "hands-in-turn covers nothing when both hands play in one measure" <|
            \_ ->
                Pattern.covers "hands-in-turn" (stepsOf [ bar [ ( 0, [ 60 ] ) ], chords [ ( ( 0, 4 ), [ 64 ], [ 48 ] ) ] ])
                    |> Expect.equal []
        , test "hands-together covers the notes of the measures where both hands play" <|
            \_ ->
                Pattern.covers "hands-together" (stepsOf [ bar [ ( 0, [ 60 ] ) ], chords [ ( ( 0, 2 ), [ 64 ], [] ), ( ( 2, 2 ), [], [ 48 ] ) ] ])
                    |> Expect.equal [ ref 1 64, ref 2 48 ]
        , test "hands-together covers nothing when the hands take turns" <|
            \_ ->
                Pattern.covers "hands-together" (stepsOf [ bar [ ( 0, [ 60 ] ) ], chords [ ( ( 0, 4 ), [], [ 48 ] ) ] ])
                    |> Expect.equal []
        ]


chordTests : Test
chordTests =
    describe "two-note-chords"
        [ test "covers the notes where one hand strikes exactly two" <|
            \_ ->
                Pattern.covers "two-note-chords" [ step 0 0 (chord RightHand [ 60, 64 ] ++ [ note LeftHand 48 ]), step 1 0.25 (chord RightHand [ 60, 64, 67 ]) ]
                    |> Expect.equal [ ref 0 60, ref 0 64 ]
        , test "covers nothing when each hand strikes one note at a time" <|
            \_ ->
                Pattern.covers "two-note-chords" [ step 0 0 [ note RightHand 60, note LeftHand 48 ] ]
                    |> Expect.equal []
        ]


pickupTests : Test
pickupTests =
    describe "pickup"
        [ test "covers the notes of a first measure shorter than its time signature" <|
            \_ ->
                Pattern.covers "pickup" (stepsOf [ asPickup 1 (bar [ ( 0, [ 67 ] ) ]), bar [ ( 0, [ 72 ] ) ] ])
                    |> Expect.equal [ ref 0 67 ]
        , test "covers nothing when the first measure is full" <|
            \_ ->
                Pattern.covers "pickup" (stepsOf [ bar [ ( 0, [ 67 ] ) ], bar [ ( 0, [ 72 ] ) ] ])
                    |> Expect.equal []
        ]


clefTests : Test
clefTests =
    describe "clef-changes"
        [ test "covers the notes struck on a staff where its clef changes" <|
            \_ ->
                Pattern.covers "clef-changes" [ step 0 0 [ note LeftHand 48 ], inTrebleBelow (step 1 0.25 [ note LeftHand 60 ]) ]
                    |> Expect.equal [ ref 1 60 ]
        , test "covers the next notes struck on the staff when its hand rests where the clef changes" <|
            \_ ->
                Pattern.covers "clef-changes"
                    [ step 0 0 [ note LeftHand 48 ]
                    , inTrebleBelow (step 1 0.25 [ note RightHand 72 ])
                    , inTrebleBelow (step 2 0.5 [ note LeftHand 60 ])
                    ]
                    |> Expect.equal [ ref 2 60 ]
        , test "covers nothing when the clefs stay the same" <|
            \_ ->
                Pattern.covers "clef-changes" [ step 0 0 [ note LeftHand 48 ], step 1 0.25 [ note LeftHand 50 ] ]
                    |> Expect.equal []
        ]


inTrebleBelow : Step -> Step
inTrebleBelow given =
    { given | clefs = { upper = Treble, lower = Treble } }


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
