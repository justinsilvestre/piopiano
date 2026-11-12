module Progress.AttemptTest exposing (suite)

import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import Progress.Attempt as Attempt exposing (Attempt, Mode(..))
import Score.Hand exposing (Hands(..))
import Test exposing (Test, describe, test)
import Time


attempt : Mode -> Maybe Float -> Attempt
attempt mode timing =
    { id = "a"
    , pieceId = "p"
    , sectionId = "s"
    , mode = mode
    , hands = RightOnly
    , tempoPercent = 80
    , accuracy = 0.9
    , timing = timing
    , wrongNotes = 2
    , stepsPlayed = 12
    , startedAt = Time.millisToPosix 99
    , durationMs = 12000
    }


{-| An attempt in which no note was played correctly.
-}
unplayed : Mode -> Maybe Float -> Attempt
unplayed mode timing =
    let
        base =
            attempt mode timing
    in
    { base | accuracy = 0 }


roundTrip : Attempt -> Result Decode.Error Attempt
roundTrip =
    Attempt.encode >> Decode.decodeValue Attempt.decoder


suite : Test
suite =
    describe "Progress.Attempt"
        [ describe "when encoded and decoded"
            [ test "returns the same practice attempt" <|
                \_ ->
                    roundTrip (attempt LearnMode Nothing)
                        |> Expect.equal (Ok (attempt LearnMode Nothing))
            , test "returns the same play attempt with its timing" <|
                \_ ->
                    roundTrip (attempt PerformMode (Just 0.75))
                        |> Expect.equal (Ok (attempt PerformMode (Just 0.75)))
            ]
        , describe "when encoded without timing"
            [ test "leaves the timing field out" <|
                \_ ->
                    Attempt.encode (attempt LearnMode Nothing)
                        |> Decode.decodeValue (Decode.maybe (Decode.field "timing" Decode.value))
                        |> Expect.equal (Ok Nothing)
            ]
        , describe "when decoding a record written before timing was recorded"
            [ test "has no timing" <|
                \_ ->
                    Encode.object
                        [ ( "id", Encode.string "a" )
                        , ( "pieceId", Encode.string "p" )
                        , ( "sectionId", Encode.string "s" )
                        , ( "mode", Encode.string "practice" )
                        , ( "hands", Encode.string "both" )
                        , ( "tempoPercent", Encode.int 100 )
                        , ( "accuracy", Encode.float 1 )
                        , ( "wrongNotes", Encode.int 0 )
                        , ( "stepsPlayed", Encode.int 3 )
                        , ( "startedAt", Encode.int 0 )
                        , ( "durationMs", Encode.int 10 )
                        ]
                        |> Decode.decodeValue (Decode.map .timing Attempt.decoder)
                        |> Expect.equal (Ok Nothing)
            ]
        , describe "when decoding a play record that scored timing although no note was correct"
            [ test "has no timing" <|
                \_ ->
                    Attempt.encode (unplayed PerformMode (Just 1))
                        |> Decode.decodeValue (Decode.map .timing Attempt.decoder)
                        |> Expect.equal (Ok Nothing)
            ]
        ]
