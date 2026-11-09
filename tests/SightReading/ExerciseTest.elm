module SightReading.ExerciseTest exposing (suite)

import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import Score.Hand exposing (Hand(..))
import SightReading.Exercise as Exercise exposing (Adaptation(..), Exercise)
import Test exposing (Test, describe, test)
import Time


exercise : Exercise
exercise =
    { id = "e"
    , pieceId = "p"
    , firstMeasure = 2
    , lastMeasure = 5
    , adaptations = [ Transposed { semitones = -2, targetFifths = -1 }, OneHand RightHand, OctaveShift LeftHand 1, ThinnedChords, OrnamentsRemoved, Augmented, TopVoiceOnly ]
    , level = 3
    , patternIds = [ "scale-run" ]
    , tempoBpm = 72
    , musicXml = "<score-partwise/>"
    , createdAt = Time.millisToPosix 1234
    }


suite : Test
suite =
    describe "SightReading.Exercise"
        [ describe "when encoded and decoded"
            [ test "returns the same exercise" <|
                \_ ->
                    Exercise.encode exercise
                        |> Decode.decodeValue Exercise.decoder
                        |> Expect.equal (Ok exercise)
            ]
        , describe "when encoding adaptations"
            [ test "writes each as an object with a kind field" <|
                \_ ->
                    Exercise.encode exercise
                        |> Decode.decodeValue (Decode.field "adaptations" (Decode.list (Decode.field "kind" Decode.string)))
                        |> Expect.equal (Ok [ "transpose", "oneHand", "octaveShift", "thinChords", "removeOrnaments", "augment", "topVoice" ])
            , test "writes the hand of a one hand adaptation as right or left" <|
                \_ ->
                    Exercise.encode exercise
                        |> Decode.decodeValue (Decode.field "adaptations" (Decode.index 1 (Decode.field "hand" Decode.string)))
                        |> Expect.equal (Ok "right")
            ]
        , describe "when decoding a record without adaptations or pattern ids"
            [ test "uses empty lists" <|
                \_ ->
                    Exercise.encode exercise
                        |> removeFields [ "adaptations", "patternIds" ]
                        |> Decode.decodeValue Exercise.decoder
                        |> Expect.equal (Ok { exercise | adaptations = [], patternIds = [] })
            ]
        , describe "when decoding an unknown adaptation"
            [ test "fails" <|
                \_ ->
                    Decode.decodeString Exercise.decoder "{\"id\":\"e\",\"pieceId\":\"p\",\"firstMeasure\":0,\"lastMeasure\":1,\"adaptations\":[{\"kind\":\"mirror\"}],\"level\":1,\"tempoBpm\":60,\"musicXml\":\"\",\"createdAt\":0}"
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        ]


removeFields : List String -> Encode.Value -> Encode.Value
removeFields names value =
    Decode.decodeValue (Decode.keyValuePairs Decode.value) value
        |> Result.withDefault []
        |> List.filter (\( name, _ ) -> not (List.member name names))
        |> Encode.object
