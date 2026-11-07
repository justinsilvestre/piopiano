module Score.KeyFindingTest exposing (suite)

import Expect
import Fixtures exposing (chord, step, tied)
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key, Letter(..))
import Score.KeyFinding as KeyFinding
import Score.KeySignature exposing (KeySignature, Mode(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.KeyFinding"
        [ ofStepsTests
        , ofPieceTests
        ]


ofStepsTests : Test
ofStepsTests =
    describe "ofSteps"
        [ test "finds C major in a C major scale and cadence" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 cMajor)
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds A minor in harmonic minor material without a signature" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 aMinor)
                    |> Expect.equal (Just (key A 0 Minor))
        , test "finds G minor written with one flat, rather than a key of the signature" <|
            \_ ->
                KeyFinding.ofSteps (inSignature -1 (transpose -2 aMinor))
                    |> Expect.equal (Just (key G 0 Minor))
        , test "spells a key with six sharps to match its signature" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 6 (transpose 6 cMajor))
                    |> Expect.equal (Just (key F 1 Major))
        , test "spells a key with six flats when the signature does not match and has no sharps" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 (transpose 6 cMajor))
                    |> Expect.equal (Just (key G -1 Major))
        , test "spells a key with six sharps when the signature does not match and has sharps" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 1 (transpose 6 cMajor))
                    |> Expect.equal (Just (key F 1 Major))
        , test "spells a key with fewer flats than sharps when the signature does not match" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 (transpose 1 cMajor))
                    |> Expect.equal (Just (key D -1 Major))
        , test "ignores tied continuations of notes" <|
            \_ ->
                KeyFinding.ofSteps (withTiedContinuations [ 61, 66, 68 ] (inSignature 0 cMajor))
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds nothing in an empty range" <|
            \_ ->
                KeyFinding.ofSteps []
                    |> Expect.equal Nothing
        , test "finds nothing in a range only a few beats long" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 [ [ 48, 52, 55 ], [ 55, 59, 62 ], [ 48, 52, 55 ] ])
                    |> Expect.equal Nothing
        , test "finds nothing in a chromatic scale" <|
            \_ ->
                KeyFinding.ofSteps (inSignature 0 (List.map List.singleton (List.range 60 71)))
                    |> Expect.equal Nothing
        ]


ofPieceTests : Test
ofPieceTests =
    describe "ofPiece"
        [ test "finds the key of a piece that states no mode" <|
            \_ ->
                KeyFinding.ofPiece (inSignature 0 cMajor)
                    |> Expect.equal (Just (key C 0 Major))
        , test "takes a stated major or minor mode as written" <|
            \_ ->
                KeyFinding.ofPiece (inStatedSignature { fifths = -1, mode = Just Minor } cMajor)
                    |> Expect.equal (Just (key D 0 Minor))
        , test "works out the tonic of a stated church mode" <|
            \_ ->
                KeyFinding.ofPiece (inStatedSignature { fifths = 0, mode = Just Dorian } cMajor)
                    |> Expect.equal (Just (key D 0 Dorian))
        , test "keeps the key a piece begins and ends in over a long passage in another key" <|
            \_ ->
                KeyFinding.ofPiece (inSignature 0 cMajor ++ inSignature 1 (List.concat (List.repeat 4 (transpose 7 cMajor))) ++ inSignature 0 cMajor |> renumbered)
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds nothing in an empty piece" <|
            \_ ->
                KeyFinding.ofPiece []
                    |> Expect.equal Nothing
        ]


{-| A C major scale followed by the chords I, IV, V, and I, one quarter note per step.
-}
cMajor : List (List Int)
cMajor =
    List.map List.singleton [ 60, 62, 64, 65, 67, 69, 71, 72 ]
        ++ [ [ 48, 52, 55 ], [ 53, 57, 60 ], [ 55, 59, 62 ], [ 48, 52, 55 ] ]


{-| An A harmonic minor scale followed by the chords i, iv, V, and i, one quarter note per step.
-}
aMinor : List (List Int)
aMinor =
    List.map List.singleton [ 57, 59, 60, 62, 64, 65, 68, 69 ]
        ++ [ [ 45, 48, 52 ], [ 50, 53, 57 ], [ 52, 56, 59 ], [ 45, 48, 52 ] ]


transpose : Int -> List (List Int) -> List (List Int)
transpose semitones =
    List.map (List.map ((+) semitones))


inSignature : Int -> List (List Int) -> List Step
inSignature fifths =
    inStatedSignature { fifths = fifths, mode = Nothing }


{-| Steps of quarter-note chords, one after another, under the given key signature.
-}
inStatedSignature : KeySignature -> List (List Int) -> List Step
inStatedSignature signature =
    List.indexedMap
        (\index midis ->
            let
                plain =
                    step index (toFloat index * 0.25) (chord RightHand midis)
            in
            { plain | keySignature = signature }
        )


{-| Gives steps joined from separate lists consecutive indexes and timestamps.
-}
renumbered : List Step -> List Step
renumbered =
    List.indexedMap
        (\index original ->
            let
                placed =
                    step index (toFloat index * 0.25) original.notes
            in
            { placed | keySignature = original.keySignature }
        )


withTiedContinuations : List Int -> List Step -> List Step
withTiedContinuations midis =
    List.map (\original -> { original | notes = original.notes ++ List.map (tied RightHand) midis })


key : Letter -> Int -> Mode -> Key
key letter alteration mode =
    { tonic = { letter = letter, alteration = alteration }, mode = mode }
