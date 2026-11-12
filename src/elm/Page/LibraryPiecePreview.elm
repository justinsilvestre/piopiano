module Page.LibraryPiecePreview exposing (byline, view)

{-| A piece in a collection's preview in the library: its title, composer, and grade, with its scores once it is practiced.
Several previews sit side by side on wide screens.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Piece exposing (Piece)
import Page.LibraryPieceRow as PieceRow
import Route exposing (Route(..))
import SightReading.PieceGrade exposing (PieceGrade)
import Ui.GradeLabel as GradeLabel
import Ui.ScorePair as ScorePair


{-| `withComposer` is unset when the whole collection shares one composer, who is then named on the collection.
-}
view : PieceRow.Context -> Bool -> Piece -> Html msg
view found withComposer piece =
    Html.li [ Attr.class "piece-preview" ]
        [ Html.span [ Attr.class "piece-preview-main" ]
            [ Html.a [ Attr.class "piece-preview-title", Attr.href (Route.toPath (PieceRoute piece.id)) ] [ Html.text piece.title ]
            , Html.span [ Attr.class "piece-preview-byline" ] [ Html.text (byline withComposer (Dict.get piece.id found.grades) piece) ]
            ]
        , Dict.get piece.id found.progress
            |> Maybe.map (.scores >> ScorePair.sideBySide)
            |> Maybe.withDefault (Html.text "")
        ]


{-| The composer, if they are to be named, and the grade, as in "Robert Schumann · Grade 3".
-}
byline : Bool -> Maybe PieceGrade -> Piece -> String
byline withComposer grade piece =
    [ if withComposer then
        PieceRow.people piece

      else
        ""
    , GradeLabel.inlineText grade
    ]
        |> List.filter (not << String.isEmpty)
        |> String.join " · "
