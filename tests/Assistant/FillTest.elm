module Assistant.FillTest exposing (suite)

import Assistant.Fill as Fill
import Assistant.Reply exposing (Proposals)
import Expect
import Library.Detail as Detail exposing (Source(..))
import Library.FileDetails exposing (FileDetails)
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece exposing (Piece)
import Test exposing (Test, describe, test)
import Time


fromFile : FileDetails
fromFile =
    { title = "Prelude Op.28 No. 20", composer = "Chopin", arranger = "" }


piece : Piece
piece =
    { id = "p", title = fromFile.title, composer = fromFile.composer, arranger = "", genre = Nothing, period = Nothing, fileName = "prelude.mxl", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 0, edition = Nothing }


none : Proposals
none =
    { title = Nothing, composer = Nothing, arranger = Nothing, genre = Nothing, period = Nothing }


known : a -> Maybe { value : a, source : Source }
known value =
    Just { value = value, source = FromKnownWork }


suite : Test
suite =
    describe "Assistant.Fill"
        [ describe "fill"
            [ test "replaces the file's composer with a fuller form of the same" <|
                \_ ->
                    Fill.fill fromFile { none | composer = known "Frédéric Chopin" } piece
                        |> .composer
                        |> Expect.equal "Frédéric Chopin"
            , test "keeps the file's composer rather than a different one" <|
                \_ ->
                    Fill.fill fromFile { none | composer = known "Franz Liszt" } piece
                        |> .composer
                        |> Expect.equal "Chopin"
            , test "keeps a composer the user typed" <|
                \_ ->
                    Fill.fill fromFile { none | composer = known "Frédéric Chopin" } { piece | composer = "F. Chopin" }
                        |> .composer
                        |> Expect.equal "F. Chopin"
            , test "fills in an empty arranger" <|
                \_ ->
                    Fill.fill fromFile { none | arranger = known "J. Smith" } piece
                        |> .arranger
                        |> Expect.equal "J. Smith"
            , test "replaces a title that stands in for a missing one with the file name" <|
                \_ ->
                    Fill.fill { fromFile | title = "" } { none | title = known "Träumerei" } { piece | title = "traumerei.mxl", fileName = "traumerei.mxl" }
                        |> .title
                        |> Expect.equal "Träumerei"
            , test "fills in the genre and period" <|
                \_ ->
                    Fill.fill fromFile { none | genre = known Genre.Classical, period = known Period.Romantic } piece
                        |> (\filled -> ( filled.genre, filled.period ))
                        |> Expect.equal ( Just Genre.Classical, Just Period.Romantic )
            , test "keeps a genre the user chose" <|
                \_ ->
                    Fill.fill fromFile { none | genre = known Genre.Classical } { piece | genre = Just Genre.Exercise }
                        |> .genre
                        |> Expect.equal (Just Genre.Exercise)
            , test "adds no period to a piece the user put in another genre" <|
                \_ ->
                    Fill.fill fromFile { none | period = known Period.Modern } { piece | genre = Just Genre.Jazz }
                        |> .period
                        |> Expect.equal Nothing
            , test "records each detail it filled in with where it came from" <|
                \_ ->
                    Fill.fill fromFile { none | composer = known "Frédéric Chopin", arranger = known "Chopin", genre = Just { value = Genre.Classical, source = FromFile } } { piece | arranger = "Typed" }
                        |> .filledByAssistant
                        |> Expect.equal [ { detail = Detail.Composer, source = FromKnownWork }, { detail = Detail.Genre, source = FromFile } ]
            ]
        , describe "adoptAll"
            [ test "takes on every proposal and keeps the rest" <|
                \_ ->
                    Fill.adoptAll { none | composer = known "Frédéric Chopin" } { title = "Prelude", composer = "Chopin", arranger = "", genre = Just Genre.Classical, period = Nothing }
                        |> Expect.equal { title = "Prelude", composer = "Frédéric Chopin", arranger = "", genre = Just Genre.Classical, period = Nothing }
            ]
        ]
