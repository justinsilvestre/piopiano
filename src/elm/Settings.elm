module Settings exposing (Appearance(..), Settings, SoundOutput(..), decoder, default, encode, preferInput)

{-| Preferences that apply across pieces.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type alias Settings =
    { soundOutput : SoundOutput
    , preferredInputs : List String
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
    { soundOutput = BuiltInSynth, preferredInputs = [], hearOwnNotes = False, appearance = System }


{-| Puts an input first among the ones the user prefers.
-}
preferInput : String -> Settings -> Settings
preferInput name settings =
    { settings | preferredInputs = name :: List.filter ((/=) name) settings.preferredInputs }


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
        , ( "preferredInputs", Encode.list Encode.string settings.preferredInputs )
        , ( "hearOwnNotes", Encode.bool settings.hearOwnNotes )
        , ( "appearance", Encode.string (appearanceToString settings.appearance) )
        ]


decoder : Decoder Settings
decoder =
    Decode.map4 Settings
        (Decode.field "soundOutput" (Decode.map soundOutputFromString Decode.string))
        (Decode.oneOf [ Decode.field "preferredInputs" (Decode.list Decode.string), Decode.succeed [] ])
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
