module Library.SectionTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.Section as Section
import Test exposing (Test, describe, test)
import Time


suite : Test
suite =
    describe "Library.Section"
        [ describe "divide"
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
                    Decode.decodeString Section.decoder """{"id": "s", "pieceId": "p", "name": "A", "startMeasure": 1, "endMeasure": 4, "createdAt": 7}"""
                        |> Result.map .updatedAt
                        |> Expect.equal (Ok (Time.millisToPosix 7))
            ]
        ]
