module SightReading exposing (SightReading, Sources(..), TempoPreference(..), decoder, default, encode)

{-| The user's sight-reading level and options. The level is stored because it is the user's decision as much as the app's.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import SightReading.Level as Level
import Time


type alias SightReading =
    { level : Int
    , levelSetAt : Time.Posix
    , dailyGoal : Int
    , tempoPreference : TempoPreference
    , sources : Sources
    , playOtherHand : Bool
    }


{-| Whether exercises are played at a relaxed tempo or at the tempo the piece is written in.
-}
type TempoPreference
    = Relaxed
    | AsWritten


type Sources
    = OwnPieces
    | OwnAndBuiltIn


default : SightReading
default =
    { level = Level.first
    , levelSetAt = Time.millisToPosix 0
    , dailyGoal = 5
    , tempoPreference = Relaxed
    , sources = OwnAndBuiltIn
    , playOtherHand = True
    }


encode : SightReading -> Encode.Value
encode sightReading =
    Encode.object
        [ ( "level", Encode.int sightReading.level )
        , ( "levelSetAt", Encode.int (Time.posixToMillis sightReading.levelSetAt) )
        , ( "dailyGoal", Encode.int sightReading.dailyGoal )
        , ( "tempoPreference", Encode.string (tempoToString sightReading.tempoPreference) )
        , ( "sources", Encode.string (sourcesToString sightReading.sources) )
        , ( "playOtherHand", Encode.bool sightReading.playOtherHand )
        ]


{-| Fields other than the level and the time it was set fall back to the defaults when absent.
-}
decoder : Decoder SightReading
decoder =
    Decode.map6 SightReading
        (Decode.field "level" Decode.int)
        (Decode.field "levelSetAt" (Decode.map Time.millisToPosix Decode.int))
        (optional "dailyGoal" Decode.int default.dailyGoal)
        (optional "tempoPreference" tempoDecoder default.tempoPreference)
        (optional "sources" sourcesDecoder default.sources)
        (optional "playOtherHand" Decode.bool default.playOtherHand)


optional : String -> Decoder a -> a -> Decoder a
optional name valueDecoder fallback =
    Decode.maybe (Decode.field name Decode.value)
        |> Decode.andThen
            (\present ->
                if present == Nothing then
                    Decode.succeed fallback

                else
                    Decode.field name valueDecoder
            )


tempoToString : TempoPreference -> String
tempoToString tempo =
    case tempo of
        Relaxed ->
            "relaxed"

        AsWritten ->
            "asWritten"


tempoDecoder : Decoder TempoPreference
tempoDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "relaxed" ->
                        Decode.succeed Relaxed

                    "asWritten" ->
                        Decode.succeed AsWritten

                    _ ->
                        Decode.fail ("Unknown tempo preference: " ++ value)
            )


sourcesToString : Sources -> String
sourcesToString sources =
    case sources of
        OwnPieces ->
            "ownPieces"

        OwnAndBuiltIn ->
            "ownAndBuiltIn"


sourcesDecoder : Decoder Sources
sourcesDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "ownPieces" ->
                        Decode.succeed OwnPieces

                    "ownAndBuiltIn" ->
                        Decode.succeed OwnAndBuiltIn

                    _ ->
                        Decode.fail ("Unknown sources: " ++ value)
            )
