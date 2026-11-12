module Page.HomeCard exposing (dateLine, relativeDay, view)

{-| A piece's row in Home's list: title, composer, and grade on the left, the scores beside them, and a date and the practice time at the end.
-}

import Calendar
import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.HomeList exposing (HomeList(..))
import Library.Piece as Piece exposing (Piece)
import Page.LibraryPieceRow as PieceRow
import Page.OwnPieceRow as OwnPieceRow exposing (Rows)
import Page.OwnPieces exposing (Msg)
import Route exposing (Route(..))
import Time
import Ui.Format as Format
import Ui.GradeLabel as GradeLabel
import Ui.ScorePair as ScorePair


{-| The card of a piece in the given list. A piece of the user's own is marked "added by you" and has the ⋯ menu.
-}
view : Rows -> HomeList -> Piece -> Html Msg
view rows list piece =
    if OwnPieceRow.isConfirming rows.own piece then
        OwnPieceRow.confirmation "home-card" piece

    else
        let
            progress =
                Dict.get piece.id rows.found.progress
        in
        Html.li [ Attr.class "home-card" ]
            ([ Html.span [ Attr.class "home-card-main" ]
                [ Html.a [ Attr.class "home-card-title", Attr.href (Route.toPath (PieceRoute piece.id)) ] [ Html.text piece.title ]
                , Html.span [ Attr.class "home-card-byline" ] (byline rows piece)
                ]
             , Html.span [ Attr.class "home-card-scores" ]
                [ case progress of
                    Just { scores } ->
                        ScorePair.sideBySide scores

                    Nothing ->
                        Html.span [ Attr.class "home-card-unpracticed" ] [ Html.text "Not practiced" ]
                ]
             , Html.span [ Attr.class "home-card-when" ]
                [ Html.span [ Attr.class "home-card-date" ] [ Html.text (dateLine rows.found list piece) ]
                , Html.span [ Attr.class "home-card-time" ]
                    [ Html.text (progress |> Maybe.map (.practiceMs >> Format.practiceTime) |> Maybe.withDefault "") ]
                ]
             , Html.span [ Attr.class "home-card-actions" ] (OwnPieceRow.actions rows.own piece)
             ]
                ++ OwnPieceRow.notes rows.session piece
            )


byline : Rows -> Piece -> List (Html msg)
byline rows piece =
    List.intersperse (Html.text " · ")
        (List.filterMap identity
            [ if PieceRow.people piece == "" then
                Nothing

              else
                Just (Html.text (PieceRow.people piece))
            , Just (GradeLabel.inline (Dict.get piece.id rows.found.grades))
            , if Piece.isBuiltIn piece then
                Nothing

              else
                Just (Html.text "added by you")
            ]
        )


{-| When the piece was last practiced, last opened, or reached its best score, depending on the list.
-}
dateLine : PieceRow.Context -> HomeList -> Piece -> String
dateLine found list piece =
    let
        progress =
            Dict.get piece.id found.progress

        day =
            relativeDay found.zone found.now
    in
    case ( list, progress ) of
        ( RecentlyPracticed, Just { lastPracticedAt } ) ->
            day lastPracticedAt

        ( BestScores, Just { best } ) ->
            best |> Maybe.map (.reachedAt >> day) |> Maybe.withDefault ""

        _ ->
            "Opened " ++ lowerRelative (day piece.lastOpenedAt)


{-| The day of a moment as seen from now: "Today", "Yesterday", "3 days ago" within the last week, and a date such as "Nov 3" before that.
-}
relativeDay : Time.Zone -> Time.Posix -> Time.Posix -> String
relativeDay zone now time =
    let
        daysAgo =
            Calendar.dayNumber (Calendar.dayKey zone now) - Calendar.dayNumber (Calendar.dayKey zone time)
    in
    if daysAgo >= 2 && daysAgo < 7 then
        String.fromInt daysAgo ++ " days ago"

    else
        Format.shortDay zone now time


lowerRelative : String -> String
lowerRelative day =
    if day == "Today" || day == "Yesterday" || String.endsWith "days ago" day then
        String.toLower day

    else
        day
