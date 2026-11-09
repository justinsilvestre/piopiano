module SightReading.DetectTimingTest exposing (suite)

import Expect
import Fixtures exposing (chord, lasting, note, shifted, spread, step, withTempo)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "The detectors for the remaining patterns, through Pattern.covers"
        [ syncopationTests
        , tempoTests
        , octaveSignTests
        , fourPartTests
        , spreadTests
        ]


syncopationTests : Test
syncopationTests =
    describe "syncopation"
        [ test "covers a quarter note that starts off the beat" <|
            \_ ->
                Pattern.covers "syncopation" [ step 0 0.125 [ note RightHand 60 ] ]
                    |> Expect.equal [ ref 0 60 ]
        , test "covers nothing for eighth notes that end on the beat" <|
            \_ ->
                Pattern.covers "syncopation" [ step 0 0.125 [ lasting 0.125 RightHand 60 ] ]
                    |> Expect.equal []
        , test "covers nothing for a quarter note on the beat" <|
            \_ ->
                Pattern.covers "syncopation" [ step 0 0.25 [ note RightHand 60 ] ]
                    |> Expect.equal []
        , test "covers nothing for a note tied from an earlier one" <|
            \_ ->
                Pattern.covers "syncopation" [ step 0 0.125 [ Fixtures.tied RightHand 60 ] ]
                    |> Expect.equal []
        ]


tempoTests : Test
tempoTests =
    describe "tempo-changes"
        [ test "covers the notes struck where the tempo changes" <|
            \_ ->
                Pattern.covers "tempo-changes" [ step 0 0 [ note RightHand 60 ], withTempo 80 (step 1 0.25 [ note RightHand 62 ]) ]
                    |> Expect.equal [ ref 1 62 ]
        , test "moves to the next step that strikes a note when the changing step strikes none" <|
            \_ ->
                Pattern.covers "tempo-changes" [ step 0 0 [ note RightHand 60 ], withTempo 80 (step 1 0.25 []), withTempo 80 (step 2 0.5 [ note RightHand 64 ]) ]
                    |> Expect.equal [ ref 2 64 ]
        , test "covers the notes struck where the tempo changes in an excerpt that begins later in the piece" <|
            \_ ->
                Pattern.covers "tempo-changes" [ step 40 10 [ note RightHand 60 ], withTempo 80 (step 41 10.25 [ note RightHand 62 ]) ]
                    |> Expect.equal [ ref 41 62 ]
        , test "covers the notes struck where words mark a tempo change" <|
            \_ ->
                Pattern.covers "tempo-changes" [ step 0 0 [ note RightHand 60 ], markingTempoChange (step 1 0.25 [ note RightHand 62 ]) ]
                    |> Expect.equal [ ref 1 62 ]
        , test "covers nothing for words that mark a tempo change at the first step" <|
            \_ ->
                Pattern.covers "tempo-changes" [ markingTempoChange (step 0 0 [ note RightHand 60 ]), step 1 0.25 [ note RightHand 62 ] ]
                    |> Expect.equal []
        , test "covers nothing when the tempo stays the same" <|
            \_ ->
                Pattern.covers "tempo-changes" [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note RightHand 62 ] ]
                    |> Expect.equal []
        ]


octaveSignTests : Test
octaveSignTests =
    describe "octave-sign"
        [ test "covers the notes under a sign" <|
            \_ ->
                Pattern.covers "octave-sign" [ step 0 0 [ shifted 1 RightHand 84, note LeftHand 48 ] ]
                    |> Expect.equal [ ref 0 84 ]
        , test "covers nothing without a sign" <|
            \_ ->
                Pattern.covers "octave-sign" [ step 0 0 [ note RightHand 84 ] ]
                    |> Expect.equal []
        ]


fourPartTests : Test
fourPartTests =
    describe "four-part-chords"
        [ test "covers a step where each hand strikes two notes" <|
            \_ ->
                Pattern.covers "four-part-chords" [ step 0 0 (chord RightHand [ 64, 67 ] ++ chord LeftHand [ 48, 55 ]) ]
                    |> Expect.equal [ ref 0 48, ref 0 55, ref 0 64, ref 0 67 ]
        , test "covers nothing when one hand strikes three and the other one" <|
            \_ ->
                Pattern.covers "four-part-chords" [ step 0 0 (chord RightHand [ 60, 64, 67 ] ++ chord LeftHand [ 48 ]) ]
                    |> Expect.equal []
        ]


spreadTests : Test
spreadTests =
    describe "spread-chords"
        [ test "covers the notes of a spread chord" <|
            \_ ->
                Pattern.covers "spread-chords" [ step 0 0 (spread RightHand [ 60, 64, 67 ]), step 1 0.25 (chord RightHand [ 60, 64 ]) ]
                    |> Expect.equal [ ref 0 60, ref 0 64, ref 0 67 ]
        ]


markingTempoChange : Step -> Step
markingTempoChange given =
    { given | marksTempoChange = True }


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
