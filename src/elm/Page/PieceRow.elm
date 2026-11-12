module Page.PieceRow exposing (Lookups, link, lookups, progress, tag)

{-| The parts of a piece's row in the library and in a collection: its title, details, grade, collection, and progress.

The row parts look up what they show in `Lookups`, which a page builds once for each view, so that a long list costs no more than one pass over the pieces.

-}

import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Collection as Collection exposing (Collection)
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece exposing (Piece)
import Progress.Attempt exposing (Attempt, Mode(..))
import Progress.Score as Score
import Score.Hand exposing (Hands(..))
import Session exposing (Session)
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)
import Time
import Ui.Format as Format
import Ui.Medal as Medal


{-| Every piece's grade, built-in piece's collection, and attempts (most recent first), by piece id.
-}
type alias Lookups =
    { grades : Dict String PieceGrade
    , collections : Dict String Collection
    , attempts : Dict String (List Attempt)
    }


lookups : Session -> Lookups
lookups session =
    { grades = Session.pieceGrades session
    , collections = Collection.membership session.collections
    , attempts = attemptsByPiece session.data.attempts
    }


attemptsByPiece : List Attempt -> Dict String (List Attempt)
attemptsByPiece attempts =
    List.sortBy (.startedAt >> Time.posixToMillis) attempts
        |> List.foldl (\attempt byPiece -> Dict.update attempt.pieceId (Maybe.withDefault [] >> (::) attempt >> Just) byPiece) Dict.empty


{-| The link that opens the piece, with its title, composer, genre, period, and grade.
-}
link : Lookups -> Piece -> Html msg
link found piece =
    Html.a [ Attr.class "piece-link", Attr.href ("/piece/" ++ piece.id) ]
        [ Html.span [ Attr.class "piece-title" ] [ Html.text piece.title ]
        , Html.span [ Attr.class "piece-composer" ] [ Html.text (people piece) ]
        , Html.span [ Attr.class "piece-category" ] [ Html.text (category found piece) ]
        ]


{-| The piece's Learn and Perform medals, earned by runs over the whole piece, and how long it has been practiced.
-}
progress : Lookups -> Piece -> Html msg
progress found piece =
    let
        attempts =
            Dict.get piece.id found.attempts |> Maybe.withDefault []

        wholePieceAttempts =
            List.filter (\attempt -> attempt.sectionId == piece.id) attempts
    in
    Html.span [ Attr.class "piece-progress" ]
        [ Medal.view LearnMode (Score.best LearnMode Both wholePieceAttempts)
        , Medal.view PerformMode (Score.best PerformMode Both wholePieceAttempts)
        , Html.span [ Attr.class "piece-time" ] [ Html.text (Format.duration (Score.totalDurationMs attempts)) ]
        ]


{-| Marks a built-in piece as built in, with the name of its collection.
-}
tag : Lookups -> Piece -> Html msg
tag found piece =
    Html.span [ Attr.class "built-in-tag" ]
        [ Html.text
            (case Dict.get piece.id found.collections of
                Just collection ->
                    "Built in · " ++ collection.title

                Nothing ->
                    "Built in"
            )
        ]


people : Piece -> String
people piece =
    if String.isEmpty piece.arranger then
        piece.composer

    else
        String.join ", " (List.filter (not << String.isEmpty) [ piece.composer, "arr. " ++ piece.arranger ])


category : Lookups -> Piece -> String
category found piece =
    String.join " · "
        (List.filterMap identity
            [ Maybe.map Genre.label piece.genre
            , Maybe.map Period.label piece.period
            , Maybe.map gradeText (Dict.get piece.id found.grades)
            ]
        )


{-| The grade, and the highest grade a harder passage reaches, as in "Grade 3 · up to Grade 5".
-}
gradeText : PieceGrade -> String
gradeText pieceGrade =
    case pieceGrade.harderPassage of
        Just passage ->
            PieceGrade.label pieceGrade.grade ++ " · up to " ++ PieceGrade.label passage.grade

        Nothing ->
            PieceGrade.label pieceGrade.grade
