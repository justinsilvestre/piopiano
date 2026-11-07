module Score.KeyTest exposing (suite)

import Expect
import Fixtures exposing (chord, step, tied)
import Json.Decode as Decode
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (ChosenKey(..), Key, Letter(..))
import Score.KeySignature exposing (KeySignature, Mode(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.Key"
        [ ofStepsTests
        , ofPieceTests
        , isSameKeyTests
        , storageTests
        ]


ofStepsTests : Test
ofStepsTests =
    describe "ofSteps"
        [ test "finds C major in a C major scale and cadence" <|
            \_ ->
                Key.ofSteps (inSignature 0 cMajor)
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds A minor in harmonic minor material without a signature" <|
            \_ ->
                Key.ofSteps (inSignature 0 aMinor)
                    |> Expect.equal (Just (key A 0 Minor))
        , test "finds G minor written with one flat, rather than a key of the signature" <|
            \_ ->
                Key.ofSteps (inSignature -1 (transpose -2 aMinor))
                    |> Expect.equal (Just (key G 0 Minor))
        , test "spells a key with six sharps to match its signature" <|
            \_ ->
                Key.ofSteps (inSignature 6 (transpose 6 cMajor))
                    |> Expect.equal (Just (key F 1 Major))
        , test "spells a key with six flats when the signature does not match and has no sharps" <|
            \_ ->
                Key.ofSteps (inSignature 0 (transpose 6 cMajor))
                    |> Expect.equal (Just (key G -1 Major))
        , test "spells a key with six sharps when the signature does not match and has sharps" <|
            \_ ->
                Key.ofSteps (inSignature 1 (transpose 6 cMajor))
                    |> Expect.equal (Just (key F 1 Major))
        , test "spells a key with fewer flats than sharps when the signature does not match" <|
            \_ ->
                Key.ofSteps (inSignature 0 (transpose 1 cMajor))
                    |> Expect.equal (Just (key D -1 Major))
        , test "ignores tied continuations of notes" <|
            \_ ->
                Key.ofSteps (withTiedContinuations [ 61, 66, 68 ] (inSignature 0 cMajor))
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds nothing in an empty range" <|
            \_ ->
                Key.ofSteps []
                    |> Expect.equal Nothing
        , test "finds nothing in a range only a few beats long" <|
            \_ ->
                Key.ofSteps (inSignature 0 [ [ 48, 52, 55 ], [ 55, 59, 62 ], [ 48, 52, 55 ] ])
                    |> Expect.equal Nothing
        , test "finds nothing in a chromatic scale" <|
            \_ ->
                Key.ofSteps (inSignature 0 (List.map List.singleton (List.range 60 71)))
                    |> Expect.equal Nothing
        ]


ofPieceTests : Test
ofPieceTests =
    describe "ofPiece"
        [ test "finds the key of a piece that states no mode" <|
            \_ ->
                Key.ofPiece (inSignature 0 cMajor)
                    |> Expect.equal (Just (key C 0 Major))
        , test "takes a stated major or minor mode as written" <|
            \_ ->
                Key.ofPiece (inStatedSignature { fifths = -1, mode = Just Minor } cMajor)
                    |> Expect.equal (Just (key D 0 Minor))
        , test "works out the tonic of a stated church mode" <|
            \_ ->
                Key.ofPiece (inStatedSignature { fifths = 0, mode = Just Dorian } cMajor)
                    |> Expect.equal (Just (key D 0 Dorian))
        , test "keeps the key a piece begins and ends in over a long passage in another key" <|
            \_ ->
                Key.ofPiece (inSignature 0 cMajor ++ inSignature 1 (List.concat (List.repeat 4 (transpose 7 cMajor))) ++ inSignature 0 cMajor |> renumbered)
                    |> Expect.equal (Just (key C 0 Major))
        , test "finds nothing in an empty piece" <|
            \_ ->
                Key.ofPiece []
                    |> Expect.equal Nothing
        ]


isSameKeyTests : Test
isSameKeyTests =
    describe "isSameKey"
        [ test "counts enharmonic spellings as the same key" <|
            \_ ->
                Key.isSameKey (key F 1 Major) (key G -1 Major)
                    |> Expect.equal True
        , test "tells apart keys with the same tonic and different modes" <|
            \_ ->
                Key.isSameKey (key F 1 Major) (key F 1 Minor)
                    |> Expect.equal False
        ]


storageTests : Test
storageTests =
    describe "encodeChosen and chosenDecoder"
        [ test "round-trip a chosen key" <|
            \_ ->
                roundTrip (ChoseKey (key F 1 Major))
                    |> Expect.equal (Ok (ChoseKey (key F 1 Major)))
        , test "round-trip a choice of no key" <|
            \_ ->
                roundTrip ChoseNoKey
                    |> Expect.equal (Ok ChoseNoKey)
        ]


roundTrip : ChosenKey -> Result Decode.Error ChosenKey
roundTrip chosen =
    Decode.decodeValue Key.chosenDecoder (Key.encodeChosen chosen)


key : Letter -> Int -> Mode -> Key
key letter alteration mode =
    { tonic = { letter = letter, alteration = alteration }, mode = mode }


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
