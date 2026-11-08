module Library.CreditTextTest exposing (suite)

import Expect
import Library.CreditText as CreditText
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Library.CreditText"
        [ describe "isPlaceholder"
            [ test "recognizes MuseScore's placeholder title, ignoring case" <|
                \_ ->
                    CreditText.isPlaceholder "Untitled Score"
                        |> Expect.equal True
            , test "accepts a real title" <|
                \_ ->
                    CreditText.isPlaceholder "Träumerei"
                        |> Expect.equal False
            ]
        , describe "isRoleLine"
            [ test "recognizes a rights line" <|
                \_ ->
                    CreditText.isRoleLine "(c) 2019 Ruth Okafor"
                        |> Expect.equal True
            , test "recognizes a pair of dates" <|
                \_ ->
                    CreditText.isRoleLine "1685 – 1750"
                        |> Expect.equal True
            , test "accepts a name" <|
                \_ ->
                    CreditText.isRoleLine "Johann Sebastian Bach"
                        |> Expect.equal False
            ]
        , describe "arrangement"
            [ test "reads a bare credit" <|
                \_ ->
                    CreditText.arrangement "arr. John Smith"
                        |> Expect.equal (Just { before = "", arranger = "John Smith" })
            , test "reads a credit for an instrument" <|
                \_ ->
                    CreditText.arrangement "Arranged for piano by Jane Doe"
                        |> Expect.equal (Just { before = "", arranger = "Jane Doe" })
            , test "ignores a word that only begins like the credit" <|
                \_ ->
                    CreditText.arrangement "Arrival of the Queen of Sheba"
                        |> Expect.equal Nothing
            ]
        , describe "cleanName"
            [ test "removes a prefix and dates" <|
                \_ ->
                    CreditText.cleanName "Music by Erik Satie (1866–1925)"
                        |> Expect.equal "Erik Satie"
            ]
        , describe "isCatalogueNumber"
            [ test "recognizes a Bach catalogue number" <|
                \_ ->
                    CreditText.isCatalogueNumber "BWV 846"
                        |> Expect.equal True
            , test "recognizes an opus with a number" <|
                \_ ->
                    CreditText.isCatalogueNumber "Op. 28, No. 20"
                        |> Expect.equal True
            , test "rejects a title" <|
                \_ ->
                    CreditText.isCatalogueNumber "Kinderszenen"
                        |> Expect.equal False
            ]
        ]
