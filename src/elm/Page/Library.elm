module Page.Library exposing (Effect(..), History(..), Model, Msg, init, update, view)

{-| The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
-}

import Assistant.Status exposing (Purpose(..), Status(..))
import Bridge.Outgoing as Outgoing
import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Detail as Detail
import Library.Facets as Facets
import Library.Piece as Piece exposing (Piece)
import Library.Sort as Sort
import Page.LibraryDetails as LibraryDetails
import Progress.PieceProgress as PieceProgress exposing (PieceProgress)
import Route exposing (LibraryQuery)
import Session exposing (Session)
import Settings.Assistant as Assistant
import SightReading.PieceGrade exposing (PieceGrade)
import Ui.Format as Format
import Ui.GradeLabel as GradeLabel
import Ui.ScorePair as ScorePair


type alias Model =
    { editing : Maybe LibraryDetails.Model
    , confirmingDelete : Maybe String
    }


type Msg
    = QueryChosen LibraryQuery
    | ImportPressed
    | EditPressed Piece
    | DetailsMsg LibraryDetails.Msg
    | RetryPressed String
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled


{-| `Navigate` shows the Library with another query, either as a new entry in the browser's history or in place of the current one.
-}
type Effect
    = Navigate LibraryQuery History
    | EditDetails String Piece.Details
    | DeletePiece String
    | AskAssistant Purpose String
    | DismissProposals String


type History
    = Push
    | Replace


init : Model
init =
    { editing = Nothing, confirmingDelete = Nothing }


update : Msg -> Model -> ( Model, Cmd Msg, List Effect )
update msg model =
    case msg of
        QueryChosen query ->
            ( model, Cmd.none, [ Navigate query Push ] )

        ImportPressed ->
            ( model, Outgoing.pickScores, [] )

        EditPressed piece ->
            ( { model | editing = Just (LibraryDetails.init piece) }, Cmd.none, [] )

        DetailsMsg detailsMsg ->
            case model.editing of
                Just form ->
                    let
                        ( editing, effects ) =
                            LibraryDetails.update detailsMsg form
                    in
                    ( { model | editing = editing }, Cmd.none, List.map detailsEffect effects )

                Nothing ->
                    ( model, Cmd.none, [] )

        RetryPressed id ->
            ( model, Cmd.none, [ AskAssistant FillIn id ] )

        DeletePressed id ->
            ( { model | confirmingDelete = Just id }, Cmd.none, [] )

        DeleteConfirmed id ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [ DeletePiece id ] )

        DeleteCancelled ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [] )


detailsEffect : LibraryDetails.Effect -> Effect
detailsEffect effect =
    case effect of
        LibraryDetails.Save id details ->
            EditDetails id details

        LibraryDetails.Close id ->
            DismissProposals id

        LibraryDetails.Ask id ->
            AskAssistant Propose id


{-| What every row looks up, built once for each view.
-}
type alias Lookups =
    { grades : Dict String PieceGrade
    , progress : Dict String PieceProgress
    }


view : Session -> LibraryQuery -> Model -> Html Msg
view session query model =
    let
        pieces =
            session.data.pieces ++ Session.builtInPieces session

        found =
            { grades = Session.pieceGrades session, progress = PieceProgress.byPiece session.data.attempts }

        matching =
            Facets.matching query.selection (Facets.index session.collections found.grades pieces)
                |> Sort.pieces (Sort.lookups session.collections found.grades found.progress pieces) query.sort
    in
    Html.main_ [ Attr.class "page page-library" ]
        [ Html.h1 [ Attr.class "visually-hidden" ] [ Html.text "Library" ]

        -- Step 2 of the redesign puts the chips here.
        , Html.div [ Attr.class "library-toolbar" ]
            [ Html.span [ Attr.class "library-count" ] [ Html.text (Format.quantity (List.length matching) "piece" "pieces") ]
            , sortMenu query
            , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add pieces" ]
            ]
        , if List.isEmpty matching then
            Html.p [ Attr.class "empty-state" ] [ Html.text "No pieces match." ]

          else
            Html.ul [ Attr.class "library-rows", Attr.attribute "aria-label" "Pieces" ]
                (List.map (pieceItem session found model) (List.take 50 matching))
        ]


sortMenu : LibraryQuery -> Html Msg
sortMenu query =
    Html.label [ Attr.class "library-sort" ]
        [ Html.span [ Attr.class "visually-hidden" ] [ Html.text "Sort" ]
        , Html.select [ Events.onInput (\chosen -> QueryChosen { query | sort = sortNamed chosen query.sort }) ]
            (List.map (\sort -> Html.option [ Attr.value (Sort.label sort), Attr.selected (sort == query.sort) ] [ Html.text (Sort.label sort) ]) Sort.all)
        ]


sortNamed : String -> Sort.Sort -> Sort.Sort
sortNamed name fallback =
    List.filter (\sort -> Sort.label sort == name) Sort.all |> List.head |> Maybe.withDefault fallback


pieceItem : Session -> Lookups -> Model -> Piece -> Html Msg
pieceItem session found model piece =
    Html.li [ Attr.class "library-row" ]
        (case model.editing of
            Just form ->
                if form.id == piece.id then
                    [ Html.map DetailsMsg (LibraryDetails.view session piece form) ]

                else
                    pieceSummary session found model piece

            Nothing ->
                pieceSummary session found model piece
        )


pieceSummary : Session -> Lookups -> Model -> Piece -> List (Html Msg)
pieceSummary session found model piece =
    [ Html.span [ Attr.class "library-row-who" ]
        [ Html.a [ Attr.class "piece-title", Attr.href ("/piece/" ++ piece.id) ] [ Html.text piece.title ]
        , Html.span [ Attr.class "piece-composer" ] [ Html.text (people piece) ]
        ]
    , GradeLabel.stacked (Dict.get piece.id found.grades)
    , case Dict.get piece.id found.progress of
        Just progress ->
            ScorePair.sideBySide progress.scores

        Nothing ->
            Html.span [ Attr.class "library-row-unpracticed" ] [ Html.text "Not practiced" ]
    , pieceActions model piece
    , assistantNote session piece
    ]


people : Piece -> String
people piece =
    if String.isEmpty piece.arranger then
        piece.composer

    else
        String.join ", " (List.filter (not << String.isEmpty) [ piece.composer, "arr. " ++ piece.arranger ])


pieceActions : Model -> Piece -> Html Msg
pieceActions model piece =
    if Piece.isBuiltIn piece then
        Html.text ""

    else if model.confirmingDelete == Just piece.id then
        Html.span [ Attr.class "piece-actions" ]
            [ Html.span [] [ Html.text "Delete this piece and its progress?" ]
            , Html.button [ Attr.class "button button-danger", Events.onClick (DeleteConfirmed piece.id) ] [ Html.text "Delete" ]
            , Html.button [ Attr.class "button", Events.onClick DeleteCancelled ] [ Html.text "Keep" ]
            ]

    else
        Html.span [ Attr.class "piece-actions" ]
            [ Html.button [ Attr.class "button button-quiet", Events.onClick (EditPressed piece) ] [ Html.text "Edit details" ]
            , Html.button [ Attr.class "button button-quiet", Events.onClick (DeletePressed piece.id) ] [ Html.text "Delete" ]
            ]


{-| What the assistant is doing about the piece, or which details it filled in that the user has not yet reviewed.
-}
assistantNote : Session -> Piece -> Html Msg
assistantNote session piece =
    case Session.assistantStatus piece.id session of
        Just (Reading FillIn) ->
            note [ Html.text "The assistant is filling in the details…" ]

        Just (Asking FillIn _) ->
            note [ Html.text "The assistant is filling in the details…" ]

        Just (Failed FillIn) ->
            note
                (Html.text "The assistant could not fill in the details. The details from the file are kept."
                    :: (if Assistant.isReady session.data.settings.assistant then
                            [ Html.button [ Attr.class "button button-quiet", Events.onClick (RetryPressed piece.id) ] [ Html.text "Try again" ] ]

                        else
                            []
                       )
                )

        _ ->
            if List.isEmpty piece.filledByAssistant then
                Html.text ""

            else
                note [ Html.text ("Filled in by the assistant: " ++ Detail.describeFilled piece.filledByAssistant ++ ". Edit the details to review them.") ]


note : List (Html Msg) -> Html Msg
note =
    Html.p [ Attr.class "assistant-note", Attr.attribute "role" "status" ]
