module Scales.Pitch exposing (Direction(..), Pitch, floorDiv, midi, plainSpelling, spelled, staffPosition, transpose)

{-| A written note and the arithmetic that spells and places it.
-}

import Score.Key exposing (Letter(..), Spelling)


{-| A written note: its spelling and its octave, numbered so that middle C is in octave 4.
-}
type alias Pitch =
    { spelling : Spelling
    , octave : Int
    }


{-| Which way a line is moving when it reaches a note, which can decide how the note is spelled.
-}
type Direction
    = Up
    | Down


letters : List ( Letter, Int )
letters =
    [ ( C, 0 ), ( D, 2 ), ( E, 4 ), ( F, 5 ), ( G, 7 ), ( A, 9 ), ( B, 11 ) ]


{-| The MIDI note number of the sound, where middle C is 60.
-}
midi : Pitch -> Int
midi pitch =
    12 * (pitch.octave + 1) + letterSemitones pitch.spelling.letter + pitch.spelling.alteration


{-| The number of letter names the note lies above the C of octave 0, which tells where it sits on a staff.
-}
staffPosition : Pitch -> Int
staffPosition pitch =
    7 * pitch.octave + letterIndex pitch.spelling.letter


{-| The note at a staff position that sounds a MIDI note number, with whatever alteration that takes.
-}
spelled : Int -> Int -> Pitch
spelled position midiNumber =
    let
        letter =
            letterAt (modBy 7 position)

        octave =
            floorDiv position 7
    in
    { spelling = { letter = letter, alteration = midiNumber - 12 * (octave + 1) - letterSemitones letter }
    , octave = octave
    }


{-| A MIDI note number spelled with no accidental when it is a white key, and otherwise with a sharp going up or a flat going down.
-}
plainSpelling : Direction -> Int -> Pitch
plainSpelling direction midiNumber =
    let
        neighbor =
            case direction of
                Up ->
                    midiNumber - 1

                Down ->
                    midiNumber + 1
    in
    case ( naturalPosition midiNumber, naturalPosition neighbor ) of
        ( Just position, _ ) ->
            spelled position midiNumber

        ( Nothing, Just position ) ->
            spelled position midiNumber

        ( Nothing, Nothing ) ->
            spelled 0 midiNumber


transpose : Int -> Pitch -> Pitch
transpose octaves pitch =
    { pitch | octave = pitch.octave + octaves }


{-| Division that rounds down, also for negative numbers.
-}
floorDiv : Int -> Int -> Int
floorDiv dividend divisor =
    (dividend - modBy divisor dividend) // divisor


{-| The staff position of a MIDI note number that is a white key.
-}
naturalPosition : Int -> Maybe Int
naturalPosition midiNumber =
    List.filter (\( _, semitones ) -> semitones == modBy 12 midiNumber) letters
        |> List.head
        |> Maybe.map (\( letter, _ ) -> 7 * (floorDiv midiNumber 12 - 1) + letterIndex letter)


letterIndex : Letter -> Int
letterIndex letter =
    List.map Tuple.first letters
        |> List.indexedMap Tuple.pair
        |> List.filter (\( _, each ) -> each == letter)
        |> List.head
        |> Maybe.map Tuple.first
        |> Maybe.withDefault 0


letterAt : Int -> Letter
letterAt index =
    List.drop index letters |> List.head |> Maybe.map Tuple.first |> Maybe.withDefault C


letterSemitones : Letter -> Int
letterSemitones letter =
    List.filter (\( each, _ ) -> each == letter) letters
        |> List.head
        |> Maybe.map Tuple.second
        |> Maybe.withDefault 0
