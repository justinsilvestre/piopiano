module Settings exposing (Appearance(..), Settings, SoundOutput(..), SuggestionGrade(..), decoder, default, encode, preferInput)

{-| Preferences that apply across pieces.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.HomeList as HomeList exposing (HomeList)
import Settings.Assistant as Assistant exposing (Assistant)


{-| `homeList` is the list Home shows the user's pieces in, and `suggestionGrade` the grade of the pieces Home suggests.
-}
type alias Settings =
    { soundOutput : SoundOutput
    , preferredInputs : List String
    , hearOwnNotes : Bool
    , appearance : Appearance
    , assistant : Assistant
    , homeList : HomeList
    , suggestionGrade : SuggestionGrade
    }


{-| Either the grade the app works out from the user's progress, or one the user chose, from 0 (Initial) up.
-}
type SuggestionGrade
    = WorkedOut
    | ChosenGrade Int


type SoundOutput
    = BuiltInSynth
    | MidiOutput String


type Appearance
    = System
    | Light
    | Dark


default : Settings
default =
    { soundOutput = BuiltInSynth, preferredInputs = [], hearOwnNotes = False, appearance = System, assistant = Assistant.default, homeList = HomeList.RecentlyPracticed, suggestionGrade = WorkedOut }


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
        , ( "assistant", Assistant.encode settings.assistant )
        , ( "homeList", HomeList.encode settings.homeList )
        , ( "suggestionGrade", encodeSuggestionGrade settings.suggestionGrade )
        ]


{-| Settings stored before a field existed, or with a value no longer known, read that field as its default.
-}
decoder : Decoder Settings
decoder =
    Decode.map7 Settings
        (Decode.field "soundOutput" (Decode.map soundOutputFromString Decode.string))
        (withDefault [] (Decode.field "preferredInputs" (Decode.list Decode.string)))
        (Decode.field "hearOwnNotes" Decode.bool)
        (Decode.field "appearance" (Decode.map appearanceFromString Decode.string))
        (withDefault Assistant.default (Decode.field "assistant" Assistant.decoder))
        (withDefault default.homeList (Decode.field "homeList" HomeList.decoder))
        (withDefault WorkedOut (Decode.field "suggestionGrade" suggestionGradeDecoder))


withDefault : a -> Decoder a -> Decoder a
withDefault value valueDecoder =
    Decode.oneOf [ valueDecoder, Decode.succeed value ]


{-| A chosen grade is stored as its number, and the worked-out grade as "worked out".
-}
encodeSuggestionGrade : SuggestionGrade -> Encode.Value
encodeSuggestionGrade suggestionGrade =
    case suggestionGrade of
        WorkedOut ->
            Encode.string "worked out"

        ChosenGrade grade ->
            Encode.int grade


suggestionGradeDecoder : Decoder SuggestionGrade
suggestionGradeDecoder =
    Decode.oneOf [ Decode.map ChosenGrade Decode.int, Decode.succeed WorkedOut ]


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
