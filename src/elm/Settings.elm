module Settings exposing (Appearance(..), Settings, SoundOutput(..), decoder, default, encode)

{-| Preferences that apply across pieces.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type alias Settings =
    { soundOutput : SoundOutput
    , midiInputId : Maybe String
    , hearOwnNotes : Bool
    , appearance : Appearance
    }


type SoundOutput
    = BuiltInSynth
    | MidiOutput String


type Appearance
    = System
    | Light
    | Dark


default : Settings
default =
    { soundOutput = BuiltInSynth, midiInputId = Nothing, hearOwnNotes = False, appearance = System }


encode : Settings -> Encode.Value
encode settings =
    Encode.object
        [ ( "soundOutput"
          , case settings.soundOutput of
                BuiltInSynth ->
                    Encode.string "synth"

                MidiOutput id ->
                    Encode.string ("midi:" ++ id)
          )
        , ( "midiInputId", Maybe.map Encode.string settings.midiInputId |> Maybe.withDefault Encode.null )
        , ( "hearOwnNotes", Encode.bool settings.hearOwnNotes )
        , ( "appearance", Encode.string (appearanceToString settings.appearance) )
        ]


decoder : Decoder Settings
decoder =
    Decode.map4 Settings
        (Decode.field "soundOutput" (Decode.map soundOutputFromString Decode.string))
        (Decode.field "midiInputId" (Decode.nullable Decode.string))
        (Decode.field "hearOwnNotes" Decode.bool)
        (Decode.field "appearance" (Decode.map appearanceFromString Decode.string))


soundOutputFromString : String -> SoundOutput
soundOutputFromString value =
    if String.startsWith "midi:" value then
        MidiOutput (String.dropLeft 5 value)

    else
        BuiltInSynth


appearanceToString : Appearance -> String
appearanceToString appearance =
    case appearance of
        System ->
            "system"

        Light ->
            "light"

        Dark ->
            "dark"


appearanceFromString : String -> Appearance
appearanceFromString value =
    case value of
        "light" ->
            Light

        "dark" ->
            Dark

        _ ->
            System
