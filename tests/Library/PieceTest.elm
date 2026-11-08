module Library.PieceTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.Detail as Detail
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece as Piece exposing (Piece)
import Score.Key exposing (ChosenKey(..), Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)
import Time


piece : Piece
piece =
    { id = "p", title = "Study", composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = "study.musicxml", musicXml = "<score/>", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 1, lastOpenedAt = Time.millisToPosix 2, edition = Nothing }


details : Piece.Details
details =
    { title = "Study", composer = "", arranger = "", genre = Nothing, period = Nothing }


storedBeforeKeys : String
storedBeforeKeys =
    """{"id": "p", "title": "Study", "composer": "", "fileName": "study.musicxml", "musicXml": "<score/>", "addedAt": 1, "lastOpenedAt": 2}"""


suite : Test
suite =
    describe "Library.Piece"
        [ describe "decoder"
            [ test "reads a piece stored before keys and details could be chosen as having none of them" <|
                \_ ->
                    Decode.decodeString Piece.decoder storedBeforeKeys
                        |> Expect.equal (Ok piece)
            , test "reads back the arranger, genre, period, and the details the assistant filled in" <|
                \_ ->
                    let
                        detailed =
                            { piece | arranger = "J. Smith", genre = Just Genre.Classical, period = Just Period.Romantic, filledByAssistant = [ { detail = Detail.Composer, source = Detail.FromKnownWork } ] }
                    in
                    Piece.encode detailed
                        |> Decode.decodeValue Piece.decoder
                        |> Expect.equal (Ok detailed)
            , test "reads back a chosen key" <|
                \_ ->
                    let
                        chosen =
                            { piece | chosenKey = Just (ChoseKey { tonic = { letter = F, alteration = 1 }, mode = Minor }) }
                    in
                    Piece.encode chosen
                        |> Decode.decodeValue Piece.decoder
                        |> Expect.equal (Ok chosen)
            , test "reads back a choice of no key" <|
                \_ ->
                    let
                        chosen =
                            { piece | chosenKey = Just ChoseNoKey }
                    in
                    Piece.encode chosen
                        |> Decode.decodeValue Piece.decoder
                        |> Expect.equal (Ok chosen)
            ]
        , describe "inCategory"
            [ test "accepts any piece when nothing is chosen" <|
                \_ ->
                    Piece.inCategory Nothing Nothing piece
                        |> Expect.equal True
            , test "accepts a piece of the chosen genre" <|
                \_ ->
                    Piece.inCategory (Just Genre.Jazz) Nothing { piece | genre = Just Genre.Jazz }
                        |> Expect.equal True
            , test "rejects a piece of another genre" <|
                \_ ->
                    Piece.inCategory (Just Genre.Jazz) Nothing { piece | genre = Just Genre.Pop }
                        |> Expect.equal False
            , test "rejects a piece without a period when a period is chosen" <|
                \_ ->
                    Piece.inCategory Nothing (Just Period.Baroque) piece
                        |> Expect.equal False
            , test "requires both the genre and the period when both are chosen" <|
                \_ ->
                    Piece.inCategory (Just Genre.Classical) (Just Period.Baroque) { piece | genre = Just Genre.Classical, period = Just Period.Romantic }
                        |> Expect.equal False
            ]
        , describe "matches"
            [ test "finds a piece by its arranger" <|
                \_ ->
                    Piece.matches "smith" { piece | arranger = "J. Smith" }
                        |> Expect.equal True
            ]
        , describe "setDetails"
            [ test "trims the text the user typed" <|
                \_ ->
                    Piece.setDetails { details | composer = "  Erik Satie " } piece
                        |> .composer
                        |> Expect.equal "Erik Satie"
            , test "keeps the period of a classical piece" <|
                \_ ->
                    Piece.setDetails { details | genre = Just Genre.Classical, period = Just Period.Baroque } piece
                        |> .period
                        |> Expect.equal (Just Period.Baroque)
            , test "drops the period of a piece in another genre" <|
                \_ ->
                    Piece.setDetails { details | genre = Just Genre.Jazz, period = Just Period.Baroque } piece
                        |> .period
                        |> Expect.equal Nothing
            , test "marks the details the assistant filled in as reviewed" <|
                \_ ->
                    Piece.setDetails details { piece | filledByAssistant = [ { detail = Detail.Genre, source = Detail.FromKnownWork } ] }
                        |> .filledByAssistant
                        |> Expect.equal []
            ]
        , describe "Library.Detail.describeFilled"
            [ test "groups the details by where they came from" <|
                \_ ->
                    Detail.describeFilled
                        [ { detail = Detail.Title, source = Detail.FromFileName }
                        , { detail = Detail.Composer, source = Detail.FromKnownWork }
                        , { detail = Detail.Genre, source = Detail.FromKnownWork }
                        , { detail = Detail.Period, source = Detail.FromKnownWork }
                        ]
                        |> Expect.equal "title from the file name; composer, genre, and period from its knowledge of the work"
            ]
        , describe "encode"
            [ test "leaves out the chosen key when there is none" <|
                \_ ->
                    Piece.encode piece
                        |> Decode.decodeValue (Decode.maybe (Decode.field "chosenKey" Decode.value))
                        |> Expect.equal (Ok Nothing)
            ]
        ]
