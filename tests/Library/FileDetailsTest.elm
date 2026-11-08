module Library.FileDetailsTest exposing (suite)

import Expect
import Library.Declared as Declared exposing (Credit, Declared)
import Library.FileDetails as FileDetails
import Test exposing (Test, describe, test)


credit : Maybe String -> Float -> Float -> List String -> Credit
credit justify fontSize y lines =
    { types = [], lines = lines, fontSize = Just fontSize, justify = justify, defaultY = Just y, page = 1 }


typed : String -> List String -> Credit
typed role lines =
    { types = [ role ], lines = lines, fontSize = Nothing, justify = Nothing, defaultY = Nothing, page = 1 }


printed : List Credit -> Declared
printed credits =
    { none | credits = credits }


none : Declared
none =
    Declared.none


{-| The first page of a prelude from the Well-Tempered Clavier as MuseScore exports it.
-}
bachPrelude : Declared
bachPrelude =
    printed
        [ credit (Just "center") 24 1793 [ "Praeludium 1" ]
        , credit (Just "center") 12 1731 [ "BWV 846" ]
        , credit (Just "right") 12 1628 [ "Johann Sebastian Bach", "1685 – 1750" ]
        ]


suite : Test
suite =
    describe "Library.FileDetails.fromDeclared"
        [ describe "when the file declares its title and composer"
            [ test "takes the work title" <|
                \_ ->
                    FileDetails.fromDeclared { none | workTitle = "Kinderszenen", movementTitle = "Träumerei" }
                        |> .title
                        |> Expect.equal "Kinderszenen"
            , test "falls back to the movement title" <|
                \_ ->
                    FileDetails.fromDeclared { none | movementTitle = "Träumerei" }
                        |> .title
                        |> Expect.equal "Träumerei"
            , test "takes the composer creator" <|
                \_ ->
                    FileDetails.fromDeclared { none | creators = [ { role = "lyricist", name = "Someone" }, { role = "composer", name = "Chopin" } ] }
                        |> .composer
                        |> Expect.equal "Chopin"
            , test "takes the arranger creator" <|
                \_ ->
                    FileDetails.fromDeclared { none | creators = [ { role = "arranger", name = "J. Smith" } ] }
                        |> .arranger
                        |> Expect.equal "J. Smith"
            , test "ignores a placeholder title in favor of the printed one" <|
                \_ ->
                    FileDetails.fromDeclared { bachPrelude | workTitle = "Untitled score" }
                        |> .title
                        |> Expect.equal "Praeludium 1, BWV 846"
            ]
        , describe "when the title and composer are only printed on the page"
            [ test "takes the largest centered text as the title, with the catalogue number beneath it" <|
                \_ ->
                    FileDetails.fromDeclared bachPrelude
                        |> .title
                        |> Expect.equal "Praeludium 1, BWV 846"
            , test "takes the right-aligned name as the composer, without the dates" <|
                \_ ->
                    FileDetails.fromDeclared bachPrelude
                        |> .composer
                        |> Expect.equal "Johann Sebastian Bach"
            , test "takes the topmost text when sizes are equal" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit Nothing 12 1500 [ "Lower" ], credit Nothing 12 1700 [ "Upper" ] ])
                        |> .title
                        |> Expect.equal "Upper"
            , test "uses the roles the file states" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ typed "composer" [ "Chopin" ], typed "title" [ "Prelude Op.28 No. 20" ] ])
                        |> .composer
                        |> Expect.equal "Chopin"
            , test "uses a title the file marks as one" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ typed "composer" [ "Chopin" ], typed "title" [ "Prelude Op.28 No. 20" ] ])
                        |> .title
                        |> Expect.equal "Prelude Op.28 No. 20"
            , test "ignores placeholders left by notation software" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ typed "title" [ "Untitled score" ], typed "composer" [ "Composer / arranger" ] ])
                        |> Expect.equal { title = "", composer = "", arranger = "" }
            , test "does not take the rights line as the composer" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit (Just "right") 10 100 [ "© 2019 Ruth Okafor" ] ])
                        |> .composer
                        |> Expect.equal ""
            , test "ignores text on later pages" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ { types = [], lines = [ "Page two" ], fontSize = Nothing, justify = Nothing, defaultY = Nothing, page = 2 } ])
                        |> .title
                        |> Expect.equal ""
            ]
        , describe "when the page credits an arrangement"
            [ test "takes the arranger from the credit" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit (Just "right") 10 100 [ "Ludwig van Beethoven, arr. J. Smith" ] ])
                        |> .arranger
                        |> Expect.equal "J. Smith"
            , test "keeps the composer before the credit" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit (Just "right") 10 100 [ "Ludwig van Beethoven, arr. J. Smith" ] ])
                        |> .composer
                        |> Expect.equal "Ludwig van Beethoven"
            , test "does not take an arranger-only line as the composer" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit (Just "right") 10 200 [ "Arranged by Jane Doe" ], credit (Just "right") 10 100 [ "Erik Satie" ] ])
                        |> .composer
                        |> Expect.equal "Erik Satie"
            , test "does not take an arrangement credit as the title" <|
                \_ ->
                    FileDetails.fromDeclared (printed [ credit (Just "center") 14 200 [ "arr. for piano by Jane Doe" ], credit (Just "center") 12 100 [ "Greensleeves" ] ])
                        |> .title
                        |> Expect.equal "Greensleeves"
            ]
        ]
