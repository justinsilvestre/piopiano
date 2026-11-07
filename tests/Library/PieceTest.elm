module Library.PieceTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.Piece as Piece exposing (Piece)
import Score.Key exposing (ChosenKey(..), Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)
import Time


piece : Piece
piece =
    { id = "p", title = "Study", composer = "", fileName = "study.musicxml", musicXml = "<score/>", chosenKey = Nothing, addedAt = Time.millisToPosix 1, lastOpenedAt = Time.millisToPosix 2 }


storedBeforeKeys : String
storedBeforeKeys =
    """{"id": "p", "title": "Study", "composer": "", "fileName": "study.musicxml", "musicXml": "<score/>", "addedAt": 1, "lastOpenedAt": 2}"""


suite : Test
suite =
    describe "Library.Piece"
        [ describe "decoder"
            [ test "reads a piece stored before keys could be chosen as having no chosen key" <|
                \_ ->
                    Decode.decodeString Piece.decoder storedBeforeKeys
                        |> Expect.equal (Ok piece)
            , test "reads back a chosen key" <|
                \_ ->
                    let
                        chosen =
                            { piece | chosenKey = Just (ChoseKey { tonic = { letter = F, alteration = 1 }, mode = Minor }) }
                    in
                    Piece.encode chosen
                        |> Decode.decodeValue Piece.decoder
                        |> Expect.equal (Ok chosen)
            , test "reads back a choice of no key" <|
                \_ ->
                    let
                        chosen =
                            { piece | chosenKey = Just ChoseNoKey }
                    in
                    Piece.encode chosen
                        |> Decode.decodeValue Piece.decoder
                        |> Expect.equal (Ok chosen)
            ]
        , describe "encode"
            [ test "leaves out the chosen key when there is none" <|
                \_ ->
                    Piece.encode piece
                        |> Decode.decodeValue (Decode.maybe (Decode.field "chosenKey" Decode.value))
                        |> Expect.equal (Ok Nothing)
            ]
        ]
