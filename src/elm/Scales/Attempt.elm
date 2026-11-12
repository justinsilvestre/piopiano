module Scales.Attempt exposing (Attempt, Kind(..), decoder, encode)

{-| One run of a scale or arpeggio, played from memory or, for `FromScore`, from its score.
Standing, the offers of the day, and level-check verdicts are worked out from these records.
`timing` is `Nothing` when no note was played correctly, since there is then nothing to time.
`level` is the scales level the attempt was played at, and `tempoBpm` the beats per minute of the click.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Time


type alias Attempt =
    { id : String
    , itemId : String
    , kind : Kind
    , level : Int
    , notes : Float
    , timing : Maybe Float
    , flow : Float
    , tempoBpm : Int
    , startedAt : Time.Posix
    , durationMs : Int
    }


{-| Why the item was played: as part of a daily set, which only older records hold, again after its score was shown, in a level check, in a practice sitting of the one item, or through to the end from its score.
-}
type Kind
    = Daily
    | Again
    | LevelCheck
    | Practice
    | FromScore


encode : Attempt -> Encode.Value
encode attempt =
    Encode.object
        ([ ( "id", Encode.string attempt.id )
         , ( "itemId", Encode.string attempt.itemId )
         , ( "kind", Encode.string (kindToString attempt.kind) )
         , ( "level", Encode.int attempt.level )
         , ( "notes", Encode.float attempt.notes )
         , ( "flow", Encode.float attempt.flow )
         , ( "tempoBpm", Encode.int attempt.tempoBpm )
         , ( "startedAt", Encode.int (Time.posixToMillis attempt.startedAt) )
         , ( "durationMs", Encode.int attempt.durationMs )
         ]
            ++ (attempt.timing |> Maybe.map (\timing -> [ ( "timing", Encode.float timing ) ]) |> Maybe.withDefault [])
        )


decoder : Decoder Attempt
decoder =
    Decode.succeed Attempt
        |> field "id" Decode.string
        |> field "itemId" Decode.string
        |> field "kind" kindDecoder
        |> field "level" Decode.int
        |> field "notes" Decode.float
        |> Decode.map2 (|>) (Decode.maybe (Decode.field "timing" Decode.float))
        |> field "flow" Decode.float
        |> field "tempoBpm" Decode.int
        |> field "startedAt" (Decode.map Time.millisToPosix Decode.int)
        |> field "durationMs" Decode.int


field : String -> Decoder a -> Decoder (a -> b) -> Decoder b
field name valueDecoder =
    Decode.map2 (|>) (Decode.field name valueDecoder)


kindToString : Kind -> String
kindToString kind =
    case kind of
        Daily ->
            "daily"

        Again ->
            "again"

        LevelCheck ->
            "levelCheck"

        Practice ->
            "practice"

        FromScore ->
            "fromScore"


kindDecoder : Decoder Kind
kindDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "daily" ->
                        Decode.succeed Daily

                    "again" ->
                        Decode.succeed Again

                    "levelCheck" ->
                        Decode.succeed LevelCheck

                    "practice" ->
                        Decode.succeed Practice

                    "fromScore" ->
                        Decode.succeed FromScore

                    _ ->
                        Decode.fail ("Unknown kind: " ++ value)
            )
