module Library.BuiltInTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.BuiltIn as BuiltIn
import Score.Key exposing (ChosenKey(..))
import Test exposing (Test, describe, test)
import Time


entry : BuiltIn.Entry
entry =
    { id = "bach-minuet", file = "bach-minuet.mxl", title = "Minuet", composer = "J. S. Bach", arranger = "", license = "Public domain", source = "https://example.org/minuet" }


choice : BuiltIn.Choice
choice =
    { id = "bach-minuet", chosenKey = Just ChoseNoKey, lastOpenedAt = Time.millisToPosix 7 }


manifest : String
manifest =
    """[{"id": "bach-minuet", "file": "bach-minuet.mxl", "title": "Minuet", "composer": "J. S. Bach", "arranger": "", "license": "Public domain", "source": "https://example.org/minuet"}]"""


suite : Test
suite =
    describe "Library.BuiltIn"
        [ describe "manifestDecoder"
            [ test "reads the entries of the manifest" <|
                \_ ->
                    Decode.decodeString BuiltIn.manifestDecoder manifest
                        |> Expect.equal (Ok [ entry ])
            ]
        , describe "toPiece"
            [ test "gives the piece its edition" <|
                \_ ->
                    BuiltIn.toPiece [] entry
                        |> .edition
                        |> Expect.equal (Just { file = "bach-minuet.mxl", license = "Public domain", source = "https://example.org/minuet" })
            , test "leaves the MusicXML out until the piece is opened" <|
                \_ ->
                    BuiltIn.toPiece [] entry
                        |> .musicXml
                        |> Expect.equal ""
            , describe "when the user has made choices for the piece"
                [ test "applies the chosen key" <|
                    \_ ->
                        BuiltIn.toPiece [ choice ] entry
                            |> .chosenKey
                            |> Expect.equal (Just ChoseNoKey)
                , test "applies when it was last opened" <|
                    \_ ->
                        BuiltIn.toPiece [ choice ] entry
                            |> .lastOpenedAt
                            |> Expect.equal (Time.millisToPosix 7)
                ]
            ]
        , describe "choiceOf"
            [ test "keeps the choices of a built-in piece" <|
                \_ ->
                    BuiltIn.toPiece [ choice ] entry
                        |> BuiltIn.choiceOf
                        |> Expect.equal (Just choice)
            , test "keeps nothing for a piece the user added" <|
                \_ ->
                    let
                        piece =
                            BuiltIn.toPiece [] entry
                    in
                    BuiltIn.choiceOf { piece | edition = Nothing }
                        |> Expect.equal Nothing
            ]
        , describe "a choice when encoded and decoded"
            [ test "is the same choice" <|
                \_ ->
                    BuiltIn.encodeChoice choice
                        |> Decode.decodeValue BuiltIn.choiceDecoder
                        |> Expect.equal (Ok choice)
            ]
        ]
