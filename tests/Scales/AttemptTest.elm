module Scales.AttemptTest exposing (suite)

import Expect
import Json.Decode as Decode
import Scales.Attempt as Attempt exposing (Attempt, Kind(..))
import Test exposing (Test, describe, test)
import Time


attempt : Kind -> Maybe Float -> Attempt
attempt kind timing =
    { id = "a"
    , itemId = "scale.c-major.right.1-octave"
    , kind = kind
    , level = 2
    , notes = 0.9
    , timing = timing
    , flow = 1
    , tempoBpm = 66
    , startedAt = Time.millisToPosix 99
    , durationMs = 12000
    }


roundTrip : Attempt -> Result Decode.Error Attempt
roundTrip =
    Attempt.encode >> Decode.decodeValue Attempt.decoder


suite : Test
suite =
    describe "Scales.Attempt"
        [ describe "when encoded and decoded"
            [ test "returns a daily attempt unchanged" <|
                \_ -> roundTrip (attempt Daily (Just 0.8)) |> Expect.equal (Ok (attempt Daily (Just 0.8)))
            , test "returns an attempt played again unchanged" <|
                \_ -> roundTrip (attempt Again (Just 0.8)) |> Expect.equal (Ok (attempt Again (Just 0.8)))
            , test "returns a level-check attempt unchanged" <|
                \_ -> roundTrip (attempt LevelCheck (Just 0.8)) |> Expect.equal (Ok (attempt LevelCheck (Just 0.8)))
            , test "returns an attempt from a practice sitting unchanged" <|
                \_ -> roundTrip (attempt Practice (Just 0.8)) |> Expect.equal (Ok (attempt Practice (Just 0.8)))
            , test "returns an attempt played from the score unchanged" <|
                \_ -> roundTrip (attempt FromScore (Just 0.8)) |> Expect.equal (Ok (attempt FromScore (Just 0.8)))
            , test "returns an attempt without timing unchanged" <|
                \_ -> roundTrip (attempt Daily Nothing) |> Expect.equal (Ok (attempt Daily Nothing))
            ]
        ]
