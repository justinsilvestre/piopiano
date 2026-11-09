module SightReading.ExerciseAttemptTest exposing (suite)

import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import Test exposing (Test, describe, test)
import Time


attempt : Kind -> ExerciseAttempt
attempt kind =
    { id = "a"
    , exerciseId = "e"
    , kind = kind
    , notes = 0.9
    , timing = Just 0.75
    , flow = 1
    , patternResults = [ { patternId = "scale-run", correct = 7, total = 8 } ]
    , tempoBpm = 72
    , startedAt = Time.millisToPosix 99
    , durationMs = 12000
    }


{-| An attempt in which no note was played correctly.
-}
unplayed : Maybe Float -> ExerciseAttempt
unplayed timing =
    let
        base =
            attempt Daily
    in
    { base | notes = 0, timing = timing }


allKinds : List Kind
allKinds =
    [ Daily, Extra, Stretch, Repeat, Placement, LevelCheck ]


suite : Test
suite =
    describe "ExerciseAttempt"
        [ describe "when encoded and decoded"
            [ test "returns the same attempt for every kind" <|
                \_ ->
                    allKinds
                        |> List.map (attempt >> ExerciseAttempt.encode >> Decode.decodeValue ExerciseAttempt.decoder)
                        |> Expect.equal (List.map (attempt >> Ok) allKinds)
            ]
        , describe "when decoding a record without pattern results"
            [ test "uses an empty list" <|
                \_ ->
                    ExerciseAttempt.encode (attempt Daily)
                        |> withoutPatternResults
                        |> Decode.decodeValue ExerciseAttempt.decoder
                        |> Expect.equal
                            (Ok
                                (let
                                    a =
                                        attempt Daily
                                 in
                                 { a | patternResults = [] }
                                )
                            )
            ]
        , describe "when encoded and decoded without timing"
            [ test "has no timing" <|
                \_ ->
                    unplayed Nothing
                        |> ExerciseAttempt.encode
                        |> Decode.decodeValue (Decode.map .timing ExerciseAttempt.decoder)
                        |> Expect.equal (Ok Nothing)
            ]
        , describe "when decoding a record that scored timing although no note was correct"
            [ test "has no timing" <|
                \_ ->
                    unplayed (Just 1)
                        |> ExerciseAttempt.encode
                        |> Decode.decodeValue (Decode.map .timing ExerciseAttempt.decoder)
                        |> Expect.equal (Ok Nothing)
            ]
        , describe "when decoding an unknown kind"
            [ test "fails" <|
                \_ ->
                    Decode.decodeString ExerciseAttempt.decoder "{\"id\":\"a\",\"exerciseId\":\"e\",\"kind\":\"bonus\",\"notes\":1,\"timing\":1,\"flow\":1,\"tempoBpm\":60,\"startedAt\":0,\"durationMs\":1}"
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        ]


withoutPatternResults : Encode.Value -> Encode.Value
withoutPatternResults value =
    Decode.decodeValue (Decode.keyValuePairs Decode.value) value
        |> Result.withDefault []
        |> List.filter (\( name, _ ) -> name /= "patternResults")
        |> Encode.object
