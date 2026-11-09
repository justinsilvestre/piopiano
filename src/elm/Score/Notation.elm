module Score.Notation exposing (Articulation(..), Clef(..), NoteValue(..), Ornament(..), Spelling, articulationDecoder, clefDecoder, noteValueDecoder, ornamentDecoder, spellingDecoder)

{-| The printed details of notes and staves: how a note is written, beyond the key it sounds.
-}

import Json.Decode as Decode exposing (Decoder)


{-| A written pitch: its letter from "A" to "G" and the sharps (positive) or flats (negative) applied to that letter.
-}
type alias Spelling =
    { letter : String
    , alter : Int
    }


{-| The notated type of a note or rest as printed, independent of ties and dots.
-}
type NoteValue
    = Whole
    | Half
    | Quarter
    | Eighth
    | Sixteenth
    | ThirtySecond
    | OtherValue


type Articulation
    = Staccato
    | Tenuto
    | Accent
    | Fermata


{-| An ornament on a note. `GraceNotes` marks a note that is preceded by grace notes.
-}
type Ornament
    = Trill
    | Mordent
    | Turn
    | GraceNotes


type Clef
    = Treble
    | Bass
    | OtherClef


spellingDecoder : Decoder Spelling
spellingDecoder =
    Decode.map2 Spelling
        (Decode.field "letter" Decode.string)
        (Decode.field "alter" Decode.int)


{-| Decodes a note value; a value this app does not name decodes as `OtherValue`.
-}
noteValueDecoder : Decoder NoteValue
noteValueDecoder =
    Decode.string
        |> Decode.map
            (\text ->
                case text of
                    "whole" ->
                        Whole

                    "half" ->
                        Half

                    "quarter" ->
                        Quarter

                    "eighth" ->
                        Eighth

                    "16th" ->
                        Sixteenth

                    "32nd" ->
                        ThirtySecond

                    _ ->
                        OtherValue
            )


articulationDecoder : Decoder Articulation
articulationDecoder =
    Decode.string
        |> Decode.andThen
            (\text ->
                case text of
                    "staccato" ->
                        Decode.succeed Staccato

                    "tenuto" ->
                        Decode.succeed Tenuto

                    "accent" ->
                        Decode.succeed Accent

                    "fermata" ->
                        Decode.succeed Fermata

                    _ ->
                        Decode.fail ("Unknown articulation: " ++ text)
            )


ornamentDecoder : Decoder Ornament
ornamentDecoder =
    Decode.string
        |> Decode.andThen
            (\text ->
                case text of
                    "trill" ->
                        Decode.succeed Trill

                    "mordent" ->
                        Decode.succeed Mordent

                    "turn" ->
                        Decode.succeed Turn

                    "grace" ->
                        Decode.succeed GraceNotes

                    _ ->
                        Decode.fail ("Unknown ornament: " ++ text)
            )


{-| Decodes a clef; a clef other than treble or bass decodes as `OtherClef`.
-}
clefDecoder : Decoder Clef
clefDecoder =
    Decode.string
        |> Decode.map
            (\text ->
                case text of
                    "treble" ->
                        Treble

                    "bass" ->
                        Bass

                    _ ->
                        OtherClef
            )
