module SightReading.DetectPitchTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.Pattern as Pattern exposing (NoteRef)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.DetectPitch, through Pattern.covers"
        [ accidentalTests
        , fiveFingerTests
        , leapTests
        , legerLineTests
        , chromaticTests
        ]


accidentalTests : Test
accidentalTests =
    describe "accidentals"
        [ test "covers the raised seventh of a minor key" <|
            \_ ->
                Pattern.covers "accidentals" (melody aHarmonicMinor)
                    |> Expect.equal [ ref 6 68 ]
        , test "covers the raised sixth of a minor key" <|
            \_ ->
                Pattern.covers "accidentals" (melody aMelodicMinor)
                    |> Expect.equal [ ref 5 66, ref 6 68 ]
        , test "covers nothing for a sharp outside a major key" <|
            \_ ->
                Pattern.covers "accidentals" (melody cMajorWithFSharp)
                    |> Expect.equal []
        , test "covers nothing when no key stands out" <|
            \_ ->
                Pattern.covers "accidentals" [ step 0 0 [ note RightHand 60, note RightHand 61 ] ]
                    |> Expect.equal []
        , test "covers nothing when every note follows the key signature" <|
            \_ ->
                Pattern.covers "accidentals" [ inKey 1 (step 0 0 [ note RightHand 66, note RightHand 67 ]) ]
                    |> Expect.equal []
        ]


chromaticTests : Test
chromaticTests =
    describe "chromatic-notes"
        [ test "covers a sharp outside a major key" <|
            \_ ->
                Pattern.covers "chromatic-notes" (melody cMajorWithFSharp)
                    |> Expect.equal [ ref 3 66 ]
        , test "covers nothing for the raised seventh of a minor key" <|
            \_ ->
                Pattern.covers "chromatic-notes" (melody aHarmonicMinor)
                    |> Expect.equal []
        , test "covers a natural on a letter the key signature sharpens" <|
            \_ ->
                Pattern.covers "chromatic-notes" (List.map (inKey 2) (melody dMajorWithCNatural))
                    |> Expect.equal [ ref 6 72 ]
        , test "covers every accidental when no key stands out" <|
            \_ ->
                Pattern.covers "chromatic-notes" (melody [ 62, 61, 60, 66, 64 ])
                    |> Expect.equal [ ref 1 61, ref 3 66 ]
        ]


{-| A harmonic minor scale on A, up and down, with G sharp as its seventh note.
-}
aHarmonicMinor : List Int
aHarmonicMinor =
    [ 57, 59, 60, 62, 64, 65, 68, 69, 64, 60, 59, 57 ]


{-| A melodic minor scale on A, rising with F sharp and G sharp, then falling to the tonic.
-}
aMelodicMinor : List Int
aMelodicMinor =
    [ 57, 59, 60, 62, 64, 66, 68, 69, 64, 60, 59, 57 ]


cMajorWithFSharp : List Int
cMajorWithFSharp =
    [ 60, 62, 64, 66, 67, 65, 64, 62, 60, 64, 67, 72 ]


dMajorWithCNatural : List Int
dMajorWithCNatural =
    [ 62, 64, 66, 67, 69, 71, 72, 71, 69, 66, 64, 62 ]


fiveFingerTests : Test
fiveFingerTests =
    describe "hand positions"
        [ test "five-finger-position covers every note when each hand spans at most a fifth" <|
            \_ ->
                Pattern.covers "five-finger-position" [ step 0 0 [ note RightHand 60, note LeftHand 48 ], step 1 0.25 [ note RightHand 67, note LeftHand 52 ] ]
                    |> Expect.equal [ ref 0 48, ref 0 60, ref 1 52, ref 1 67 ]
        , test "five-finger-position covers nothing when a hand spans more than a fifth" <|
            \_ ->
                Pattern.covers "five-finger-position" (melody [ 60, 69 ])
                    |> Expect.equal []
        , test "outside-five-finger-position covers the notes beyond the fifth above the first measure's lowest note" <|
            \_ ->
                Pattern.covers "outside-five-finger-position" (melody [ 62, 60, 64, 65, 69, 67 ])
                    |> Expect.equal [ ref 4 69 ]
        , test "outside-five-finger-position covers nothing when each hand spans at most a fifth" <|
            \_ ->
                Pattern.covers "outside-five-finger-position" (melody [ 64, 62, 60, 67 ])
                    |> Expect.equal []
        ]


leapTests : Test
leapTests =
    describe "leaps-beyond-a-fifth"
        [ test "covers each note more than a fifth from the hand's previous note" <|
            \_ ->
                Pattern.covers "leaps-beyond-a-fifth" [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note LeftHand 48 ], step 2 0.5 [ note RightHand 72 ], step 3 0.75 [ note RightHand 74 ] ]
                    |> Expect.equal [ ref 2 72 ]
        , test "covers nothing for a leap of a fifth" <|
            \_ ->
                Pattern.covers "leaps-beyond-a-fifth" (melody [ 60, 67, 60 ])
                    |> Expect.equal []
        ]


legerLineTests : Test
legerLineTests =
    describe "leger-lines"
        [ test "covers notes above or below the treble and bass staves' plain range" <|
            \_ ->
                Pattern.covers "leger-lines" [ step 0 0 [ note RightHand 84, note RightHand 72, note LeftHand 38, note LeftHand 48 ], step 1 0.25 [ note RightHand 59, note LeftHand 62 ] ]
                    |> Expect.equal [ ref 0 38, ref 0 84, ref 1 59, ref 1 62 ]
        , test "covers the A on the first leger line above the treble staff" <|
            \_ ->
                Pattern.covers "leger-lines" [ step 0 0 [ note RightHand 81 ] ]
                    |> Expect.equal [ ref 0 81 ]
        , test "covers the E on the first leger line below the bass staff" <|
            \_ ->
                Pattern.covers "leger-lines" [ step 0 0 [ note LeftHand 40 ] ]
                    |> Expect.equal [ ref 0 40 ]
        , test "covers nothing from middle C to the A above the treble staff, or from the E below the bass staff to middle C" <|
            \_ ->
                Pattern.covers "leger-lines" [ step 0 0 [ note RightHand 60, note RightHand 79, note LeftHand 41, note LeftHand 60 ] ]
                    |> Expect.equal []
        ]


{-| Quarter notes in the right hand, four to a measure.
-}
melody : List Int -> List Step
melody midis =
    List.indexedMap (\index midi -> step index (toFloat index / 4) [ note RightHand midi ]) midis


inKey : Int -> Step -> Step
inKey fifths given =
    { given | keySignature = { fifths = fifths, mode = Nothing } }


ref : Int -> Int -> NoteRef
ref stepIndex midi =
    { stepIndex = stepIndex, midi = midi }
