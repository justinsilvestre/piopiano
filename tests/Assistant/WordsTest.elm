module Assistant.WordsTest exposing (suite)

import Assistant.Words as Words
import Expect
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Assistant.Words"
        [ describe "isFullerForm"
            [ test "accepts a full name for a surname" <|
                \_ ->
                    Words.isFullerForm "Chopin" "Frédéric Chopin"
                        |> Expect.equal True
            , test "accepts a name written out for its initials" <|
                \_ ->
                    Words.isFullerForm "J. S. Bach" "Johann Sebastian Bach"
                        |> Expect.equal True
            , test "accepts a title with its key added" <|
                \_ ->
                    Words.isFullerForm "Prelude Op.28 No. 20" "Prelude in C minor, Op. 28 No. 20"
                        |> Expect.equal True
            , test "rejects a different name" <|
                \_ ->
                    Words.isFullerForm "Chopin" "Franz Liszt"
                        |> Expect.equal False
            , test "rejects a form that drops a word" <|
                \_ ->
                    Words.isFullerForm "Prelude Op. 28 No. 20" "Prelude No. 20"
                        |> Expect.equal False
            ]
        , describe "catalogueNumbers"
            [ test "writes catalogue numbers the same way whatever their spelling" <|
                \_ ->
                    Words.catalogueNumbers "Träumerei, Opus 15 Nr. 7"
                        |> Expect.equal [ "op 15", "no 7" ]
            ]
        , describe "isGenericTitle"
            [ test "recognizes a form and a key" <|
                \_ ->
                    Words.isGenericTitle "Prelude in E minor"
                        |> Expect.equal True
            , test "recognizes a form with an opus number" <|
                \_ ->
                    Words.isGenericTitle "Impromptu in A-flat, Op. 12"
                        |> Expect.equal True
            , test "accepts a catalogue that belongs to one composer" <|
                \_ ->
                    Words.isGenericTitle "Praeludium 1, BWV 846"
                        |> Expect.equal False
            , test "accepts a title with a name of its own" <|
                \_ ->
                    Words.isGenericTitle "Träumerei"
                        |> Expect.equal False
            ]
        ]
