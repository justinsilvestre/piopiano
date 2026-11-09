module Library.SectionTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.Section as Section exposing (Section)
import Score.Key exposing (ChosenKey(..), Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)
import Time


section : Section
section =
    { id = "s", pieceId = "p", name = "A", startMeasure = 1, endMeasure = 4, chosenKey = Nothing, createdAt = Time.millisToPosix 7, updatedAt = Time.millisToPosix 7 }


storedBeforeKeys : String
storedBeforeKeys =
    """{"id": "s", "pieceId": "p", "name": "A", "startMeasure": 1, "endMeasure": 4, "createdAt": 7}"""


suite : Test
suite =
    describe "Library.Section"
        [ describe "wholePiece"
            [ test "starts at the score's first measure, such as a pickup numbered 0" <|
                \_ ->
                    Section.wholePiece "p" 0 105
                        |> .startMeasure
                        |> Expect.equal 0
            ]
        , describe "divide"
            [ test "starts a new range at each division" <|
                \_ ->
                    Section.divide 1 12 [ 5, 9 ]
                        |> Expect.equal [ ( 1, 4 ), ( 5, 8 ), ( 9, 12 ) ]
            , test "accepts divisions in any order" <|
                \_ ->
                    Section.divide 1 12 [ 9, 5 ]
                        |> Expect.equal [ ( 1, 4 ), ( 5, 8 ), ( 9, 12 ) ]
            , test "ignores divisions outside the range or at its start" <|
                \_ ->
                    Section.divide 5 12 [ 2, 5, 13, 8 ]
                        |> Expect.equal [ ( 5, 7 ), ( 8, 12 ) ]
            , test "ignores repeated divisions" <|
                \_ ->
                    Section.divide 1 4 [ 3, 3 ]
                        |> Expect.equal [ ( 1, 2 ), ( 3, 4 ) ]
            , test "keeps a single-measure range at the end" <|
                \_ ->
                    Section.divide 1 4 [ 4 ]
                        |> Expect.equal [ ( 1, 3 ), ( 4, 4 ) ]
            ]
        , describe "containing"
            [ test "lists the sections that include a measure, shortest first" <|
                \_ ->
                    Section.containing 6
                        [ { section | id = "long", startMeasure = 1, endMeasure = 12 }
                        , { section | id = "short", startMeasure = 5, endMeasure = 8 }
                        , { section | id = "elsewhere", startMeasure = 9, endMeasure = 12 }
                        ]
                        |> List.map .id
                        |> Expect.equal [ "short", "long" ]
            , test "includes sections that start or end at the measure" <|
                \_ ->
                    Section.containing 4
                        [ { section | id = "ending", startMeasure = 1, endMeasure = 4 }
                        , { section | id = "starting", startMeasure = 4, endMeasure = 9 }
                        ]
                        |> List.map .id
                        |> Expect.equal [ "ending", "starting" ]
            ]
        , describe "rangeName"
            [ test "names a range by its first and last measure" <|
                \_ ->
                    Section.rangeName 5 12
                        |> Expect.equal "Measures 5–12"
            , test "names a single measure on its own" <|
                \_ ->
                    Section.rangeName 7 7
                        |> Expect.equal "Measure 7"
            ]
        , describe "decoder"
            [ test "treats a section stored without a change time as last changed when it was created" <|
                \_ ->
                    Decode.decodeString Section.decoder storedBeforeKeys
                        |> Result.map .updatedAt
                        |> Expect.equal (Ok (Time.millisToPosix 7))
            , test "reads a section stored before keys could be chosen as having no chosen key" <|
                \_ ->
                    Decode.decodeString Section.decoder storedBeforeKeys
                        |> Expect.equal (Ok section)
            , test "reads back a chosen key" <|
                \_ ->
                    let
                        chosen =
                            { section | chosenKey = Just (ChoseKey { tonic = { letter = B, alteration = -1 }, mode = Major }) }
                    in
                    Section.encode chosen
                        |> Decode.decodeValue Section.decoder
                        |> Expect.equal (Ok chosen)
            ]
        , describe "encode"
            [ test "leaves out the chosen key when there is none" <|
                \_ ->
                    Section.encode section
                        |> Decode.decodeValue (Decode.maybe (Decode.field "chosenKey" Decode.value))
                        |> Expect.equal (Ok Nothing)
            ]
        ]
