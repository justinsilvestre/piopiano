module Score.KeySignature exposing (KeySignature, Mode(..), decoder, modeDecoder, modeToString, none)

{-| The key signature written in a score, and the mode the score states for it, if any.
-}

import Json.Decode as Decode exposing (Decoder)


{-| `fifths` counts sharps when positive and flats when negative.
-}
type alias KeySignature =
    { fifths : Int
    , mode : Maybe Mode
    }


type Mode
    = Major
    | Minor
    | Dorian
    | Phrygian
    | Lydian
    | Mixolydian
    | Aeolian
    | Ionian
    | Locrian


{-| The signature of a score that writes none: no sharps or flats, and no stated mode.
-}
none : KeySignature
none =
    { fifths = 0, mode = Nothing }


modeToString : Mode -> String
modeToString mode =
    case mode of
        Major ->
            "major"

        Minor ->
            "minor"

        Dorian ->
            "dorian"

        Phrygian ->
            "phrygian"

        Lydian ->
            "lydian"

        Mixolydian ->
            "mixolydian"

        Aeolian ->
            "aeolian"

        Ionian ->
            "ionian"

        Locrian ->
            "locrian"


decoder : Decoder KeySignature
decoder =
    Decode.map2 KeySignature
        (Decode.field "fifths" Decode.int)
        (Decode.field "mode" (Decode.nullable modeDecoder))


{-| Decodes a mode by its MusicXML name, such as "major" or "dorian".
-}
modeDecoder : Decoder Mode
modeDecoder =
    Decode.string
        |> Decode.andThen
            (\text ->
                case List.filter (\mode -> modeToString mode == text) allModes of
                    mode :: _ ->
                        Decode.succeed mode

                    [] ->
                        Decode.fail ("Unknown mode: " ++ text)
            )


allModes : List Mode
allModes =
    [ Major, Minor, Dorian, Phrygian, Lydian, Mixolydian, Aeolian, Ionian, Locrian ]
