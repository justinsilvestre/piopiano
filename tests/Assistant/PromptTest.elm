module Assistant.PromptTest exposing (suite)

import Assistant.Prompt as Prompt
import Expect
import Library.Declared as Declared
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Assistant.Prompt.forPiece"
        [ test "lists the file name and each declared detail on a line of its own" <|
            \_ ->
                let
                    none =
                        Declared.none

                    declared =
                        { none
                            | workTitle = "Prelude Op.28 No. 20"
                            , creators = [ { role = "composer", name = "Chopin" } ]
                            , rights = [ "Public domain" ]
                            , credits = [ { types = [], lines = [ "Prelude", "Op. 28" ], fontSize = Nothing, justify = Nothing, defaultY = Nothing, page = 1 } ]
                        }
                in
                Prompt.forPiece "prelude.mxl" declared
                    |> .user
                    |> Expect.equal
                        (String.join "\n"
                            [ "File name: prelude.mxl"
                            , "Declared by the file:"
                            , "- work-title: Prelude Op.28 No. 20"
                            , "- rights: Public domain"
                            , "- creator (composer): Chopin"
                            , "- printed on the page: Prelude | Op. 28"
                            ]
                        )
        , test "says when the file declares nothing" <|
            \_ ->
                Prompt.forPiece "score.mxl" Declared.none
                    |> .user
                    |> Expect.equal "File name: score.mxl\nDeclared by the file:\n- nothing"
        ]
