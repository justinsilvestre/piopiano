module Page.PieceRow exposing (Lookups, link, lookups, progress, tag)

{-| The parts of a piece's row in the library and in a collection: its title, details, level, collection, and progress.

The row parts look up what they show in `Lookups`, which a page builds once for each view, so that a long list costs no more than one pass over the pieces.

-}

import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Collection as Collection exposing (Collection)
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece exposing (Piece)
import Progress.Attempt exposing (Attempt)
import Progress.Mastery as Mastery
import Session exposing (Session)
import SightReading.PieceLevel as PieceLevel exposing (PieceLevel)
import Time
import Ui.Format as Format
import Ui.MasteryLabel as MasteryLabel


{-| Every piece's level, built-in piece's collection, and attempts (most recent first), by piece id.
-}
type alias Lookups =
    { levels : Dict String PieceLevel
    , collections : Dict String Collection
    , attempts : Dict String (List Attempt)
    }


lookups : Session -> Lookups
lookups session =
    { levels = Session.pieceLevels session
    , collections = Collection.membership session.collections
    , attempts = attemptsByPiece session.data.attempts
    }


attemptsByPiece : List Attempt -> Dict String (List Attempt)
attemptsByPiece attempts =
    List.sortBy (.startedAt >> Time.posixToMillis) attempts
        |> List.foldl (\attempt byPiece -> Dict.update attempt.pieceId (Maybe.withDefault [] >> (::) attempt >> Just) byPiece) Dict.empty


{-| The link that opens the piece, with its title, composer, genre, period, and level.
-}
link : Lookups -> Piece -> Html msg
link found piece =
    Html.a [ Attr.class "piece-link", Attr.href ("/piece/" ++ piece.id) ]
        [ Html.span [ Attr.class "piece-title" ] [ Html.text piece.title ]
        , Html.span [ Attr.class "piece-composer" ] [ Html.text (people piece) ]
        , Html.span [ Attr.class "piece-category" ] [ Html.text (category found piece) ]
        ]


{-| How well the piece has been learned, and how long it has been practiced.
-}
progress : Lookups -> Piece -> Html msg
progress found piece =
    let
        attempts =
            Dict.get piece.id found.attempts |> Maybe.withDefault []
    in
    Html.span [ Attr.class "piece-progress" ]
        [ MasteryLabel.view attempts
        , Html.span [ Attr.class "piece-time" ] [ Html.text (Format.duration (Mastery.totalDurationMs attempts)) ]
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
            , Maybe.map PieceLevel.label (Dict.get piece.id found.levels)
            ]
        )
