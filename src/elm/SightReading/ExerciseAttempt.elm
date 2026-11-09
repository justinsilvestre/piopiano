module SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..), PatternResult, decoder, encode)

{-| One recorded performance of a sight-reading exercise.
Standing, streaks, and today's set are derived from these records.
`timing` is `Nothing` when no note was played correctly, since there is then nothing to time.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Time


type alias ExerciseAttempt =
    { id : String
    , exerciseId : String
    , kind : Kind
    , notes : Float
    , timing : Maybe Float
    , flow : Float
    , patternResults : List PatternResult
    , tempoBpm : Int
    , startedAt : Time.Posix
    , durationMs : Int
    }


type Kind
    = Daily
    | Extra
    | Stretch
    | Repeat
    | Placement
    | LevelCheck


{-| How many of a pattern's notes were played correctly.
-}
type alias PatternResult =
    { patternId : String
    , correct : Int
    , total : Int
    }


encode : ExerciseAttempt -> Encode.Value
encode attempt =
    Encode.object
        ([ ( "id", Encode.string attempt.id )
         , ( "exerciseId", Encode.string attempt.exerciseId )
         , ( "kind", Encode.string (kindToString attempt.kind) )
         , ( "notes", Encode.float attempt.notes )
         , ( "flow", Encode.float attempt.flow )
         , ( "patternResults", Encode.list encodePatternResult attempt.patternResults )
         , ( "tempoBpm", Encode.int attempt.tempoBpm )
         , ( "startedAt", Encode.int (Time.posixToMillis attempt.startedAt) )
         , ( "durationMs", Encode.int attempt.durationMs )
         ]
            ++ (attempt.timing |> Maybe.map (\timing -> [ ( "timing", Encode.float timing ) ]) |> Maybe.withDefault [])
        )


{-| Records without pattern results decode with an empty list.
Older records scored timing as 1 when no note was played correctly; these decode without timing.
-}
decoder : Decoder ExerciseAttempt
decoder =
    Decode.succeed ExerciseAttempt
        |> field "id" Decode.string
        |> field "exerciseId" Decode.string
        |> field "kind" kindDecoder
        |> field "notes" Decode.float
        |> Decode.map2 (|>) (Decode.maybe (Decode.field "timing" Decode.float))
        |> field "flow" Decode.float
        |> Decode.map2 (|>) patternResultsDecoder
        |> field "tempoBpm" Decode.int
        |> field "startedAt" (Decode.map Time.millisToPosix Decode.int)
        |> field "durationMs" Decode.int
        |> Decode.map withoutUnfoundedTiming


withoutUnfoundedTiming : ExerciseAttempt -> ExerciseAttempt
withoutUnfoundedTiming attempt =
    if attempt.notes == 0 then
        { attempt | timing = Nothing }

    else
        attempt


patternResultsDecoder : Decoder (List PatternResult)
patternResultsDecoder =
    Decode.maybe (Decode.field "patternResults" Decode.value)
        |> Decode.andThen
            (\present ->
                if present == Nothing then
                    Decode.succeed []

                else
                    Decode.field "patternResults" (Decode.list patternResultDecoder)
            )


field : String -> Decoder a -> Decoder (a -> b) -> Decoder b
field name valueDecoder =
    Decode.map2 (|>) (Decode.field name valueDecoder)


encodePatternResult : PatternResult -> Encode.Value
encodePatternResult result =
    Encode.object
        [ ( "patternId", Encode.string result.patternId )
        , ( "correct", Encode.int result.correct )
        , ( "total", Encode.int result.total )
        ]


patternResultDecoder : Decoder PatternResult
patternResultDecoder =
    Decode.map3 PatternResult
        (Decode.field "patternId" Decode.string)
        (Decode.field "correct" Decode.int)
        (Decode.field "total" Decode.int)


kindToString : Kind -> String
kindToString kind =
    case kind of
        Daily ->
            "daily"

        Extra ->
            "extra"

        Stretch ->
            "stretch"

        Repeat ->
            "repeat"

        Placement ->
            "placement"

        LevelCheck ->
            "levelCheck"


kindDecoder : Decoder Kind
kindDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "daily" ->
                        Decode.succeed Daily

                    "extra" ->
                        Decode.succeed Extra

                    "stretch" ->
                        Decode.succeed Stretch

                    "repeat" ->
                        Decode.succeed Repeat

                    "placement" ->
                        Decode.succeed Placement

                    "levelCheck" ->
                        Decode.succeed LevelCheck

                    _ ->
                        Decode.fail ("Unknown kind: " ++ value)
            )
