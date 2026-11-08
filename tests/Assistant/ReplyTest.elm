module Assistant.ReplyTest exposing (suite)

import Assistant.Reply as Reply exposing (Context, Proposals)
import Expect
import Json.Encode as Encode
import Library.Detail exposing (Source(..))
import Library.Genre as Genre
import Library.Period as Period
import Test exposing (Test, describe, test)


context : Context
context =
    { title = "score.musicxml", fileTitle = "", rights = [] }


{-| A reply in which only the given details have a value.
-}
reply : List ( String, String, String ) -> String
reply details =
    let
        detail name =
            case List.filter (\( candidate, _, _ ) -> candidate == name) details of
                ( _, value, source ) :: _ ->
                    Encode.object [ ( "value", Encode.string value ), ( "source", Encode.string source ) ]

                [] ->
                    Encode.object [ ( "value", Encode.null ), ( "source", Encode.null ) ]
    in
    Encode.encode 0 (Encode.object (List.map (\name -> ( name, detail name )) [ "title", "composer", "arranger", "genre", "period" ]))


read : Context -> List ( String, String, String ) -> Result String Proposals
read readContext details =
    Reply.read readContext (reply details) |> Result.mapError (always "not read")


suite : Test
suite =
    describe "Assistant.Reply.read"
        [ test "reads each detail with where it came from" <|
            \_ ->
                read context [ ( "composer", "Frédéric Chopin", "file" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok (Just { value = "Frédéric Chopin", source = FromFile }))
        , test "reads a genre from the app's list" <|
            \_ ->
                read context [ ( "genre", "Film and game", "known work" ) ]
                    |> Result.map (.genre >> Maybe.map .value)
                    |> Expect.equal (Ok (Just Genre.FilmAndGame))
        , test "drops a genre outside the app's list" <|
            \_ ->
                read context [ ( "genre", "Sacred", "known work" ) ]
                    |> Result.map .genre
                    |> Expect.equal (Ok Nothing)
        , test "keeps the period of a classical piece" <|
            \_ ->
                read context [ ( "genre", "Classical", "known work" ), ( "period", "Romantic", "known work" ) ]
                    |> Result.map (.period >> Maybe.map .value)
                    |> Expect.equal (Ok (Just Period.Romantic))
        , test "drops the period of a piece in another genre" <|
            \_ ->
                read context [ ( "genre", "Jazz", "known work" ), ( "period", "Modern", "known work" ) ]
                    |> Result.map .period
                    |> Expect.equal (Ok Nothing)
        , test "joins the spaces in a name, including narrow no-break spaces" <|
            \_ ->
                read context [ ( "composer", "C.\u{202F}L.  Hanon", "file" ) ]
                    |> Result.map (.composer >> Maybe.map .value)
                    |> Expect.equal (Ok (Just "C. L. Hanon"))
        , test "drops text that is not a plain name" <|
            \_ ->
                read context [ ( "composer", "<b>Bach</b>", "file" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok Nothing)
        , test "drops text that is too long" <|
            \_ ->
                read context [ ( "title", String.repeat 200 "a", "file name" ) ]
                    |> Result.map .title
                    |> Expect.equal (Ok Nothing)
        , test "drops a placeholder" <|
            \_ ->
                read context [ ( "composer", "Composer / arranger", "file" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok Nothing)
        , test "drops a composer who is the rights holder" <|
            \_ ->
                read { context | rights = [ "(c) 2019 Ruth Okafor" ] } [ ( "composer", "Ruth Okafor", "file" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok Nothing)
        , test "drops a composer known only from a generic title" <|
            \_ ->
                read { context | title = "Impromptu in A-flat, Op. 12" } [ ( "composer", "Frédéric Chopin", "known work" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok Nothing)
        , test "keeps a composer of a generic title when the file names them" <|
            \_ ->
                read { context | title = "Prelude in E minor" } [ ( "composer", "Frédéric Chopin", "file name" ) ]
                    |> Result.map (.composer >> Maybe.map .value)
                    |> Expect.equal (Ok (Just "Frédéric Chopin"))
        , test "drops a composer known only from a generic title the assistant proposed" <|
            \_ ->
                read context [ ( "title", "Fugue in G minor", "file name" ), ( "composer", "Johann Sebastian Bach", "known work" ) ]
                    |> Result.map .composer
                    |> Expect.equal (Ok Nothing)
        , test "drops a title that loses the file's catalogue number" <|
            \_ ->
                read { context | fileTitle = "Träumerei, Op. 15 No. 7" } [ ( "title", "Träumerei", "file" ) ]
                    |> Result.map .title
                    |> Expect.equal (Ok Nothing)
        , test "keeps a title that keeps the file's catalogue number" <|
            \_ ->
                read { context | fileTitle = "Prelude Op.28 No. 20" } [ ( "title", "Prelude in C minor, Op. 28 No. 20", "file" ) ]
                    |> Result.map (.title >> Maybe.map .value)
                    |> Expect.equal (Ok (Just "Prelude in C minor, Op. 28 No. 20"))
        , test "fails on a reply that is not JSON" <|
            \_ ->
                Reply.read context "{\"title\": "
                    |> Result.toMaybe
                    |> Expect.equal Nothing
        ]
