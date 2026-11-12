module Scales.Ladder exposing (Ladder, forShape, rungOf)

{-| The notes a scale or arpeggio steps through, numbered as rungs: rung 0 is the note the ladder is built from, in octave 4,
and each rung up is the next note of the shape, spelled as it is written.
-}

import Scales.Item exposing (MinorForm(..), Shape(..), Tonality(..))
import Scales.Pitch as Pitch exposing (Direction(..), Pitch)
import Score.Key exposing (Letter(..), Spelling)


{-| `perOctave` is the number of rungs in an octave. A note can be spelled differently going up and going down, as in a melodic minor scale.
-}
type alias Ladder =
    { perOctave : Int
    , at : Direction -> Int -> Pitch
    }


{-| The ladder of a shape in a key, for a hand that starts on a given note.
Keyed shapes are built from the key note; chromatic, whole-tone, and diminished-seventh shapes from the hand's starting note.
-}
forShape : Shape -> Spelling -> Spelling -> Ladder
forShape shape key handStart =
    case shape of
        Scale tonality ->
            { perOctave = 7, at = scaleNote (pattern tonality) key }

        ScaleInThirds ->
            { perOctave = 7, at = scaleNote (pattern Major) key }

        ScaleInSixths ->
            { perOctave = 7, at = scaleNote (pattern Major) key }

        Arpeggio tonality _ ->
            chord (pattern tonality) key [ 0, 2, 4 ]

        DominantSeventh ->
            chord (pattern Major) key [ 4, 6, 8, 10 ]

        Chromatic ->
            { perOctave = 12, at = evenStep 1 handStart }

        WholeTone ->
            { perOctave = 6, at = evenStep 2 handStart }

        DiminishedSeventh ->
            { perOctave = 4, at = \_ -> diminishedNote handStart }


{-| The rung within the first octave of a ladder that is written with the given spelling, if any.
-}
rungOf : Ladder -> Spelling -> Maybe Int
rungOf ladder spelling =
    List.range 0 (ladder.perOctave - 1)
        |> List.filter (\rung -> (ladder.at Up rung).spelling == spelling)
        |> List.head


{-| The semitones of each degree above the key note, going up and going down.
-}
pattern : Tonality -> Direction -> List Int
pattern tonality direction =
    case ( tonality, direction ) of
        ( Major, _ ) ->
            [ 0, 2, 4, 5, 7, 9, 11 ]

        ( Minor Natural, _ ) ->
            naturalMinor

        ( Minor Harmonic, _ ) ->
            [ 0, 2, 3, 5, 7, 8, 11 ]

        ( Minor Melodic, Up ) ->
            [ 0, 2, 3, 5, 7, 9, 11 ]

        ( Minor Melodic, Down ) ->
            naturalMinor


naturalMinor : List Int
naturalMinor =
    [ 0, 2, 3, 5, 7, 8, 10 ]


{-| A note of the key's scale, one letter per degree, so that its spelling follows the key.
-}
scaleNote : (Direction -> List Int) -> Spelling -> Direction -> Int -> Pitch
scaleNote degrees key direction rung =
    let
        keyNote =
            { spelling = key, octave = 4 }

        semitones =
            List.drop (modBy 7 rung) (degrees direction) |> List.head |> Maybe.withDefault 0
    in
    Pitch.spelled (Pitch.staffPosition keyNote + rung) (Pitch.midi keyNote + 12 * Pitch.floorDiv rung 7 + semitones)


{-| The notes of a chord built from the given degrees of the key's scale, repeated in each octave.
-}
chord : (Direction -> List Int) -> Spelling -> List Int -> Ladder
chord degrees key tones =
    let
        count =
            List.length tones

        toneAt rung =
            7 * Pitch.floorDiv rung count + (List.drop (modBy count rung) tones |> List.head |> Maybe.withDefault 0)
    in
    { perOctave = count, at = \direction rung -> scaleNote degrees key direction (toneAt rung) }


{-| Notes an equal number of semitones apart, spelled with sharps going up and flats coming down,
except that the starting note keeps its own spelling in every octave.
-}
evenStep : Int -> Spelling -> Direction -> Int -> Pitch
evenStep semitones start direction rung =
    let
        first =
            { spelling = start, octave = 4 }

        distance =
            semitones * rung
    in
    if modBy 12 distance == 0 then
        Pitch.transpose (distance // 12) first

    else
        Pitch.plainSpelling direction (Pitch.midi first + distance)


{-| A note of a diminished seventh chord, spelled as a stack of thirds unless that would need a double accidental or a sharp or flat on a white key.
The starting note keeps its own spelling in every octave.
-}
diminishedNote : Spelling -> Int -> Pitch
diminishedNote start rung =
    let
        first =
            { spelling = start, octave = 4 }
    in
    if modBy 4 rung == 0 then
        Pitch.transpose (Pitch.floorDiv rung 4) first

    else
        let
            midiNumber =
                Pitch.midi first + 3 * rung

            stacked =
                Pitch.spelled (Pitch.staffPosition first + 7 * Pitch.floorDiv rung 4 + 2 * modBy 4 rung) midiNumber
        in
        if isPlain stacked.spelling then
            stacked

        else
            Pitch.plainSpelling Up midiNumber


isPlain : Spelling -> Bool
isPlain spelling =
    abs spelling.alteration
        <= 1
        && not (List.member ( spelling.letter, spelling.alteration ) [ ( E, 1 ), ( B, 1 ), ( F, -1 ), ( C, -1 ) ])
