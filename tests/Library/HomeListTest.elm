module Library.HomeListTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.HomeList as HomeList exposing (HomeList(..))
import Library.Piece exposing (Piece)
import Progress.Attempt
import Progress.AttemptFixtures exposing (atDay, learn, onSection, perform)
import Progress.PieceProgress as PieceProgress
import Test exposing (Test, describe, test)
import Time


{-| A piece with the given title, its id the title in lower case, last opened on the given millisecond.
-}
piece : String -> Int -> Piece
piece title lastOpenedAt =
    { id = String.toLower title, title = title, composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = "", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix lastOpenedAt, edition = Nothing }


titles : { list : HomeList, pieces : List Piece } -> List String
titles arranged =
    List.map .title arranged.pieces


perfectLearn : String -> Progress.Attempt.Attempt
perfectLearn pieceId =
    let
        run =
            learn pieceId 1
    in
    { run | wrongNotes = 0 }


suite : Test
suite =
    describe "Library.HomeList"
        [ describe "decoder"
            [ test "reads back every list" <|
                \_ ->
                    HomeList.all
                        |> List.map (HomeList.encode >> Decode.decodeValue HomeList.decoder)
                        |> Expect.equal (List.map Ok HomeList.all)
            , test "fails on an unknown list" <|
                \_ ->
                    Decode.decodeString HomeList.decoder "\"other\""
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        , test "labels every list" <|
            \_ ->
                List.map HomeList.label HomeList.all
                    |> Expect.equal [ "Recently practiced", "Recently opened", "Best scores" ]
        , describe "arrange"
            [ describe "for recently practiced"
                [ test "lists the practiced pieces, latest practice first" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 0.5 |> atDay 2, learn "b" 0.5 |> atDay 5 ]) RecentlyPracticed [ piece "A" 9, piece "B" 9, piece "C" 9 ]
                            |> titles
                            |> Expect.equal [ "B", "A" ]
                , test "breaks ties by title, ignoring case" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "b" 0.5, learn "a" 0.5 ]) RecentlyPracticed [ piece "b" 0, piece "A" 0 ]
                            |> titles
                            |> Expect.equal [ "A", "b" ]
                , test "falls back to recently opened when nothing was practiced" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece []) RecentlyPracticed [ piece "A" 9 ]
                            |> .list
                            |> Expect.equal RecentlyOpened
                ]
            , describe "for recently opened"
                [ test "lists the opened pieces, latest first" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece []) RecentlyOpened [ piece "A" 3, piece "B" 0, piece "C" 7 ]
                            |> titles
                            |> Expect.equal [ "C", "A" ]
                , test "is empty when nothing was opened" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece []) RecentlyOpened [ piece "A" 0 ]
                            |> titles
                            |> Expect.equal []
                ]
            , describe "for best scores"
                [ test "lists the pieces with a score, highest first" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 0.5, learn "b" 0.9, learn "c" 0.5 |> onSection "s" ]) BestScores [ piece "A" 9, piece "B" 9, piece "C" 9 ]
                            |> titles
                            |> Expect.equal [ "B", "A" ]
                , test "puts a perfect score before an equal one that is not" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 1, perfectLearn "b" ]) BestScores [ piece "A" 0, piece "B" 0 ]
                            |> titles
                            |> Expect.equal [ "B", "A" ]
                , test "puts a Perform score before an equal Learn score" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 0.9, perform "b" 0.9 ]) BestScores [ piece "A" 0, piece "B" 0 ]
                            |> titles
                            |> Expect.equal [ "B", "A" ]
                , test "puts the score reached most recently first among equals" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 0.9 |> atDay 2, learn "b" 0.9 |> atDay 4 ]) BestScores [ piece "A" 0, piece "B" 0 ]
                            |> titles
                            |> Expect.equal [ "B", "A" ]
                , test "says the list was used" <|
                    \_ ->
                        HomeList.arrange (PieceProgress.byPiece [ learn "a" 0.9 ]) BestScores [ piece "A" 0 ]
                            |> .list
                            |> Expect.equal BestScores
                ]
            ]
        ]
