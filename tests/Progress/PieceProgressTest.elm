module Progress.PieceProgressTest exposing (suite)

import Dict
import Expect
import Progress.Attempt exposing (Mode(..))
import Progress.AttemptFixtures exposing (atDay, learn, onSection, perform)
import Progress.PieceProgress as PieceProgress
import Test exposing (Test, describe, test)
import Time


suite : Test
suite =
    describe "Progress.PieceProgress"
        [ describe "byPiece"
            [ test "groups attempts by piece" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.5, learn "b" 0.5 ]
                        |> Dict.keys
                        |> Expect.equal [ "a", "b" ]
            , test "dates the last practice by the latest attempt on any section" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.5 |> atDay 2, learn "a" 0.5 |> onSection "s1" |> atDay 5, learn "a" 0.5 |> atDay 3 ]
                        |> Dict.get "a"
                        |> Maybe.map (.lastPracticedAt >> Time.posixToMillis)
                        |> Expect.equal (Just (Time.posixToMillis (atDay 5 (learn "a" 0)).startedAt))
            , test "adds up the practice time of every attempt" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.5, learn "a" 0.5 |> onSection "s1" ]
                        |> Dict.get "a"
                        |> Maybe.map .practiceMs
                        |> Expect.equal (Just 2000)
            ]
        , describe "best"
            [ test "is the higher score of the two modes" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.9, perform "a" 0.8 ]
                        |> Dict.get "a"
                        |> Maybe.andThen .best
                        |> Maybe.map .mode
                        |> Expect.equal (Just LearnMode)
            , test "is the Perform score when the two are equal" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.9, perform "a" 0.9 ]
                        |> Dict.get "a"
                        |> Maybe.andThen .best
                        |> Maybe.map .mode
                        |> Expect.equal (Just PerformMode)
            , test "counts only runs over the whole piece" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.5, learn "a" 0.9 |> onSection "s1" ]
                        |> Dict.get "a"
                        |> Maybe.andThen .best
                        |> Maybe.map (.score >> .percent)
                        |> Expect.equal (Just 0.5)
            , test "is absent when no run covered the whole piece" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.9 |> onSection "s1" ]
                        |> Dict.get "a"
                        |> Maybe.andThen .best
                        |> Expect.equal Nothing
            , test "is dated by the first run that reached it" <|
                \_ ->
                    PieceProgress.byPiece [ learn "a" 0.9 |> atDay 4, learn "a" 0.9 |> atDay 2, learn "a" 0.5 |> atDay 1 ]
                        |> Dict.get "a"
                        |> Maybe.andThen .best
                        |> Maybe.map .reachedAt
                        |> Expect.equal (Just (atDay 2 (learn "a" 0)).startedAt)
            ]
        ]
