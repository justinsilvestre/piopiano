module Page.LibraryPieceRow exposing (Context, Shown, context, details, people, view, whenParts)

{-| A piece's row in the library, with its full details: title, composer, where it comes from, genre and period, grade, scores, practice time, and when it was last practiced or opened.
On wide screens the details sit in columns that line up from row to row; on phones, practice time, date, and the other details move to a second line.
-}

import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Collection as Collection exposing (Collection)
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece as Piece exposing (Piece)
import Progress.PieceProgress exposing (PieceProgress)
import Route exposing (Route(..))
import Session exposing (Session)
import SightReading.PieceGrade exposing (PieceGrade)
import Time
import Ui.Format as Format
import Ui.GradeLabel as GradeLabel
import Ui.ScorePair as ScorePair


{-| What the rows look up, built once for each view. `membership` gives the collection of each built-in piece.
-}
type alias Context =
    { grades : Dict String PieceGrade
    , progress : Dict String PieceProgress
    , membership : Dict String Collection
    , zone : Time.Zone
    , now : Time.Posix
    }


context : Session -> Dict String PieceGrade -> Dict String PieceProgress -> Context
context session grades progress =
    { grades = grades
    , progress = progress
    , membership = Collection.membership session.collections
    , zone = session.zone
    , now = session.now
    }


{-| How the row appears where it is shown. Inside a collection's group a row has its number in the set and leaves out the collection, and the composer too when the whole collection shares one.
`actions` and `notes` hold the controls and assistant notes of the user's own pieces.
-}
type alias Shown msg =
    { number : Maybe Int
    , withComposer : Bool
    , withCollection : Bool
    , actions : List (Html msg)
    , notes : List (Html msg)
    }


view : Context -> Shown msg -> Piece -> Html msg
view found shown piece =
    let
        progress =
            Dict.get piece.id found.progress
    in
    Html.li [ Attr.class "piece-row" ]
        ([ Html.span [ Attr.class "piece-row-heading" ]
            [ Html.a [ Attr.class "piece-row-title", Attr.href (Route.toPath (PieceRoute piece.id)) ]
                [ Html.text (numbered shown.number piece.title) ]
            , if shown.withComposer && people piece /= "" then
                Html.span [ Attr.class "piece-row-composer" ] [ Html.text (" · " ++ people piece) ]

              else
                Html.text ""
            ]
         , Html.span [ Attr.class "piece-row-grade" ] [ GradeLabel.stacked (Dict.get piece.id found.grades) ]
         , Html.span [ Attr.class "piece-row-scores" ]
            [ case progress of
                Just { scores } ->
                    ScorePair.sideBySide scores

                Nothing ->
                    Html.span [ Attr.class "piece-row-unpracticed" ] [ Html.text "Not practiced" ]
            ]
         , Html.span [ Attr.class "piece-row-more" ]
            [ Html.span [ Attr.class "piece-row-details" ] [ Html.text (details (place found.membership shown.withCollection piece) piece) ]
            , Html.span [ Attr.class "piece-row-when" ]
                (List.map (\part -> Html.span [] [ Html.text part ]) (whenParts found.zone found.now progress piece))
            ]
         , Html.span [ Attr.class "piece-row-actions" ] shown.actions
         ]
            ++ shown.notes
        )


numbered : Maybe Int -> String -> String
numbered number title =
    case number of
        Just position ->
            String.fromInt position ++ ". " ++ title

        Nothing ->
            title


{-| The composer, and the arranger after "arr.".
-}
people : Piece -> String
people piece =
    [ piece.composer, arranger piece.arranger ]
        |> List.filter (not << String.isEmpty)
        |> String.join ", "


arranger : String -> String
arranger name =
    if String.isEmpty name then
        ""

    else
        "arr. " ++ name


place : Dict String Collection -> Bool -> Piece -> Maybe String
place membership withCollection piece =
    if not withCollection then
        Nothing

    else if Piece.isBuiltIn piece then
        Dict.get piece.id membership |> Maybe.map .title

    else
        Just "Added by you"


{-| Where the piece comes from, if it is to be named, then its genre and period, as in "Album for the Young · Classical · Romantic". A period named like the genre is given once.
-}
details : Maybe String -> Piece -> String
details from piece =
    let
        genre =
            Maybe.map Genre.label piece.genre

        period =
            Maybe.map Period.label piece.period
                |> Maybe.andThen
                    (\label ->
                        if Just label == genre then
                            Nothing

                        else
                            Just label
                    )
    in
    [ from, genre, period ]
        |> List.filterMap identity
        |> String.join " · "


{-| The practice time and the day of the last practice, or else the day the piece was last opened, if it ever was.
-}
whenParts : Time.Zone -> Time.Posix -> Maybe PieceProgress -> Piece -> List String
whenParts zone now progress piece =
    case progress of
        Just { practiceMs, lastPracticedAt } ->
            [ Format.practiceTime practiceMs, Format.shortDay zone now lastPracticedAt ]

        Nothing ->
            if Time.posixToMillis piece.lastOpenedAt == 0 then
                []

            else
                [ "Opened " ++ lowerRelative (Format.shortDay zone now piece.lastOpenedAt) ]


lowerRelative : String -> String
lowerRelative day =
    if day == "Today" || day == "Yesterday" then
        String.toLower day

    else
        day
