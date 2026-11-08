module Assistant.Prompt exposing (Prompt, forPiece, schema)

{-| What the app asks the assistant about a piece: instructions, the text the file declares about
itself, and the shape the reply must have. The notes are never part of it.
-}

import Json.Encode as Encode
import Library.Declared exposing (Declared)
import Library.Genre as Genre
import Library.Period as Period


type alias Prompt =
    { system : String
    , user : String
    }


forPiece : String -> Declared -> Prompt
forPiece fileName declared =
    { system = instructions, user = describe fileName declared }


{-| Lists the file name and each declared detail on a line of its own.
-}
describe : String -> Declared -> String
describe fileName declared =
    let
        field name value =
            if String.isEmpty value then
                []

            else
                [ "- " ++ name ++ ": " ++ value ]

        creator { role, name } =
            "- creator ("
                ++ (if String.isEmpty role then
                        "no role"

                    else
                        role
                   )
                ++ "): "
                ++ name

        printed =
            List.concatMap .lines declared.credits

        declaredLines =
            List.concat
                [ field "work-number" declared.workNumber
                , field "work-title" declared.workTitle
                , field "movement-number" declared.movementNumber
                , field "movement-title" declared.movementTitle
                , List.concatMap (field "rights") declared.rights
                , List.map creator declared.creators
                , field "printed on the page" (String.join " | " printed)
                ]
    in
    String.join "\n"
        (("File name: " ++ fileName)
            :: "Declared by the file:"
            :: (if List.isEmpty declaredLines then
                    [ "- nothing" ]

                else
                    declaredLines
               )
        )


instructions : String
instructions =
    String.join "\n"
        [ "You fill in details about a piano score for the library of a practice app."
        , "You see only text the file declares about itself, plus its file name. Never the notes."
        , ""
        , "Fields:"
        , "- title: the name of the piece as a musician would write it. Keep catalogue and movement numbers (Op., BWV, K., No.). If the file declares no title, take it from the file name, cleaned of noise such as extensions, underscores, \"easy\", \"v2\", \"final\" and the composer's name. If the file name is meaningless (for example \"score\" or \"untitled\"), null."
        , "- composer: the full name of the composer, written \"Given Family\" (for example \"Frédéric Chopin\", \"Johann Sebastian Bach\"). Expand initials or a bare surname only when the file names a famous composer and you are certain who is meant."
        , "- arranger: only a person the file credits with an arrangement (\"arr.\", \"arranged by\", \"transcribed by\", an arranger creator)."
        , "- genre: one of " ++ String.join ", " (List.map Genre.label Genre.all) ++ ", or null."
        , "- period: for Classical pieces only, one of Baroque (to 1750), Classical (1750 to 1820), Romantic (1820 to 1900), Modern (after 1900); otherwise null."
        , ""
        , "For every field give a source:"
        , "- \"file\": the declared text says it."
        , "- \"file name\": the file name says it."
        , "- \"known work\": you recognise the piece itself, and are certain of the answer."
        , ""
        , "Rules against guessing:"
        , "- Never make up a composer. Give one only when (a) the file declares it, (b) the file name names it, or (c) the piece is a famous work whose composer you are certain of. Otherwise null. Folk songs, traditional tunes and hymn tunes with no named composer get null. Do not pick a famous composer just because the title or form is generic (a \"Prelude in E minor\" or \"Fugue in G minor\" has many composers)."
        , "- Placeholder text such as \"Composer\", \"Composer / arranger\", \"Untitled score\", \"Subtitle\" means nothing was declared. Ignore it, and use the file name and your knowledge of the piece instead."
        , "- The owner named in the rights line, or the software that exported the file, is not the composer or arranger."
        , "- A name under the wrong role (for example the composer's name as \"arranger\" or \"lyricist\") is the composer when the title or file name shows it is a classical or well-known piece by that person. Then put it in composer, and leave arranger null."
        , "- Keep names as the file gives them if the person is not famous: never add a first name or initials that the file does not give."
        , "- genre and period may be inferred from the composer and title. Leave them null only when you cannot tell. period is null for anything that is not Classical."
        , "- When a field is unsupported, set value and source to null. A null is far better than a wrong answer."
        ]


{-| The JSON schema the reply must follow: each detail is a value or null, with where it came from.
-}
schema : Encode.Value
schema =
    let
        nullableEnum values =
            Encode.object [ ( "enum", Encode.list identity (List.map Encode.string values ++ [ Encode.null ]) ) ]

        detail value =
            Encode.object
                [ ( "type", Encode.string "object" )
                , ( "properties", Encode.object [ ( "value", value ), ( "source", nullableEnum [ "file", "file name", "known work" ] ) ] )
                , ( "required", Encode.list Encode.string [ "value", "source" ] )
                ]

        text =
            Encode.object [ ( "type", Encode.list Encode.string [ "string", "null" ] ) ]

        details =
            [ ( "title", detail text )
            , ( "composer", detail text )
            , ( "arranger", detail text )
            , ( "genre", detail (nullableEnum (List.map Genre.label Genre.all)) )
            , ( "period", detail (nullableEnum (List.map Period.label Period.all)) )
            ]
    in
    Encode.object
        [ ( "type", Encode.string "object" )
        , ( "properties", Encode.object details )
        , ( "required", Encode.list (Tuple.first >> Encode.string) details )
        ]
