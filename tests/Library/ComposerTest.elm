module Library.ComposerTest exposing (suite)

import Expect
import Library.Composer as Composer
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Library.Composer"
        [ describe "listed"
            [ test "puts the family name first" <|
                \_ ->
                    Composer.listed "Johann Sebastian Bach"
                        |> Expect.equal "Bach, Johann Sebastian"
            , test "keeps a note in parentheses after the given names" <|
                \_ ->
                    Composer.listed "Christian Petzold (attr. J. S. Bach)"
                        |> Expect.equal "Petzold, Christian (attr. J. S. Bach)"
            , test "lists a name that stands for no one person as written" <|
                \_ ->
                    Composer.listed "Traditional"
                        |> Expect.equal "Traditional"
            , test "lists a collective name of several words as written" <|
                \_ ->
                    Composer.listed "Traditional English"
                        |> Expect.equal "Traditional English"
            , test "keeps a generational suffix with the family name" <|
                \_ ->
                    Composer.listed "Johann Strauss II"
                        |> Expect.equal "Strauss II, Johann"
            , test "keeps a name already written family name first" <|
                \_ ->
                    Composer.listed "Bach, Johann Sebastian"
                        |> Expect.equal "Bach, Johann Sebastian"
            ]
        , describe "tally"
            [ test "sorts composers by family name" <|
                \_ ->
                    Composer.tally [ "Ludwig van Beethoven", "Johann Sebastian Bach", "Frédéric Chopin" ]
                        |> List.map Tuple.first
                        |> Expect.equal [ "Johann Sebastian Bach", "Ludwig van Beethoven", "Frédéric Chopin" ]
            , test "sorts by family name, ignoring a note in parentheses" <|
                \_ ->
                    Composer.tally [ "Johann Sebastian Bach (attr.)", "Christian Petzold (attr. J. S. Bach)", "Carl Czerny" ]
                        |> List.map Tuple.first
                        |> Expect.equal [ "Johann Sebastian Bach (attr.)", "Carl Czerny", "Christian Petzold (attr. J. S. Bach)" ]
            , test "sorts a name that stands for no one person as written" <|
                \_ ->
                    Composer.tally [ "Traditional", "Erik Satie", "Peter Tchaikovsky" ]
                        |> List.map Tuple.first
                        |> Expect.equal [ "Erik Satie", "Peter Tchaikovsky", "Traditional" ]
            , test "sorts accented family names with their plain letters" <|
                \_ ->
                    Composer.tally [ "Antonín Dvořák", "Ernő Dohnányi", "Claude Debussy" ]
                        |> List.map Tuple.first
                        |> Expect.equal [ "Claude Debussy", "Ernő Dohnányi", "Antonín Dvořák" ]
            , test "counts each composer spelled the same way as one" <|
                \_ ->
                    Composer.tally [ "Erik Satie", "Carl Czerny", "Erik Satie" ]
                        |> Expect.equal [ ( "Carl Czerny", 1 ), ( "Erik Satie", 2 ) ]
            , test "leaves out pieces without a composer" <|
                \_ ->
                    Composer.tally [ "", " ", "Erik Satie" ]
                        |> Expect.equal [ ( "Erik Satie", 1 ) ]
            ]
        ]
