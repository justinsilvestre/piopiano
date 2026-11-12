module Page.ComposerPickerTest exposing (suite)

import Expect
import Page.ComposerPicker as ComposerPicker
import Test exposing (Test, describe, test)


tallied : List ( String, Int )
tallied =
    [ ( "Johann Sebastian Bach", 5 ), ( "Antonín Dvořák", 2 ), ( "Edvard Grieg", 3 ), ( "Erik Satie", 1 ), ( "Traditional", 4 ) ]


suite : Test
suite =
    describe "Page.ComposerPicker"
        [ describe "common"
            [ test "keeps the most common composers, most pieces first" <|
                \_ -> ComposerPicker.common 2 Nothing tallied |> Expect.equal [ ( "Johann Sebastian Bach", 5 ), ( "Traditional", 4 ) ]
            , test "orders composers with the same count from A to Z" <|
                \_ ->
                    ComposerPicker.common 2 Nothing [ ( "Erik Satie", 1 ), ( "Antonín Dvořák", 1 ), ( "Edvard Grieg", 1 ) ]
                        |> Expect.equal [ ( "Antonín Dvořák", 1 ), ( "Edvard Grieg", 1 ) ]
            , test "adds a selected composer outside the most common at the end" <|
                \_ ->
                    ComposerPicker.common 2 (Just "Erik Satie") tallied
                        |> Expect.equal [ ( "Johann Sebastian Bach", 5 ), ( "Traditional", 4 ), ( "Erik Satie", 1 ) ]
            , test "does not repeat a selected composer among the most common" <|
                \_ -> ComposerPicker.common 2 (Just "Traditional") tallied |> List.length |> Expect.equal 2
            , test "adds a selected composer missing from the tally with no pieces" <|
                \_ -> ComposerPicker.common 1 (Just "Ann Lee") tallied |> Expect.equal [ ( "Johann Sebastian Bach", 5 ), ( "Ann Lee", 0 ) ]
            ]
        , describe "search"
            [ test "lists every composer from A to Z when nothing is typed" <|
                \_ ->
                    ComposerPicker.search "" tallied
                        |> List.map Tuple.first
                        |> Expect.equal [ "Johann Sebastian Bach", "Antonín Dvořák", "Edvard Grieg", "Erik Satie", "Traditional" ]
            , test "finds composers ignoring case" <|
                \_ -> ComposerPicker.search "GRIEG" tallied |> Expect.equal [ ( "Edvard Grieg", 3 ) ]
            , test "finds composers ignoring accents" <|
                \_ -> ComposerPicker.search "dvorak" tallied |> Expect.equal [ ( "Antonín Dvořák", 2 ) ]
            , test "finds composers by given and family name in any order" <|
                \_ -> ComposerPicker.search "bach johann" tallied |> Expect.equal [ ( "Johann Sebastian Bach", 5 ) ]
            , test "finds nothing for an unknown name" <|
                \_ -> ComposerPicker.search "mozart" tallied |> Expect.equal []
            ]
        ]
