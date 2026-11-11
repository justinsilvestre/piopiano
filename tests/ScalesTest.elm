module ScalesTest exposing (suite)

import Expect
import Json.Decode as Decode
import Scales
import Test exposing (Test, describe, test)
import Time


suite : Test
suite =
    describe "Scales"
        [ describe "when encoded and decoded"
            [ test "returns the same record" <|
                \_ ->
                    let
                        scales =
                            { level = 3, levelSetAt = Time.millisToPosix 42, dailyGoal = 4 }
                    in
                    Scales.encode scales
                        |> Decode.decodeValue Scales.decoder
                        |> Expect.equal (Ok scales)
            ]
        , describe "when decoded without a daily goal"
            [ test "uses the default daily goal" <|
                \_ ->
                    Decode.decodeString Scales.decoder """{"level": 0, "levelSetAt": 1}"""
                        |> Result.map .dailyGoal
                        |> Expect.equal (Ok Scales.defaultDailyGoal)
            ]
        ]
