module SightReadingTest exposing (suite)

import Expect
import Json.Decode as Decode
import SightReading exposing (Sources(..), TempoPreference(..))
import Test exposing (Test, describe, test)
import Time


custom : SightReading.SightReading
custom =
    { level = 4, levelSetAt = Time.millisToPosix 77, dailyGoal = 8, tempoPreference = AsWritten, sources = OwnPieces, playOtherHand = False }


suite : Test
suite =
    describe "SightReading"
        [ describe "when encoded and decoded"
            [ test "returns the same record" <|
                \_ ->
                    SightReading.encode custom
                        |> Decode.decodeValue SightReading.decoder
                        |> Expect.equal (Ok custom)
            ]
        , describe "when decoding a record without options"
            [ test "fills in the default options" <|
                \_ ->
                    Decode.decodeString SightReading.decoder "{\"level\": 3, \"levelSetAt\": 5}"
                        |> Expect.equal (Ok { level = 3, levelSetAt = Time.millisToPosix 5, dailyGoal = 5, tempoPreference = Relaxed, sources = OwnAndBuiltIn, playOtherHand = True })
            ]
        , describe "when decoding an unknown tempo preference"
            [ test "fails" <|
                \_ ->
                    Decode.decodeString SightReading.decoder "{\"level\": 3, \"levelSetAt\": 5, \"tempoPreference\": \"fast\"}"
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        , describe "default"
            [ test "starts at the Initial level with a goal of 5" <|
                \_ ->
                    ( SightReading.default.level, SightReading.default.dailyGoal )
                        |> Expect.equal ( 0, 5 )
            ]
        ]
