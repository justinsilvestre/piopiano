module Page.Library exposing (Effect(..), Model, Msg, RenameForm, init, update, view)

{-| The library screen: the list of pieces, search, import, rename, and delete.
-}

import Bridge.Outgoing as Outgoing
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Piece as Piece exposing (Piece)
import Progress.Mastery as Mastery
import Session exposing (Session)
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge


type alias Model =
    { search : String
    , renaming : Maybe RenameForm
    , confirmingDelete : Maybe String
    }


type alias RenameForm =
    { id : String
    , title : String
    , composer : String
    }


type Msg
    = SearchChanged String
    | ImportPressed
    | RenamePressed Piece
    | RenameChanged RenameForm
    | RenameSubmitted
    | RenameCancelled
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = RenamePiece { id : String, title : String, composer : String }
    | DeletePiece String
    | BadgeChanged InstrumentBadge.Msg


init : Model
init =
    { search = "", renaming = Nothing, confirmingDelete = Nothing }


update : Msg -> Model -> ( Model, Cmd Msg, List Effect )
update msg model =
    case msg of
        SearchChanged search ->
            ( { model | search = search }, Cmd.none, [] )

        ImportPressed ->
            ( model, Outgoing.pickScores, [] )

        RenamePressed piece ->
            ( { model | renaming = Just { id = piece.id, title = piece.title, composer = piece.composer } }, Cmd.none, [] )

        RenameChanged form ->
            ( { model | renaming = Just form }, Cmd.none, [] )

        RenameSubmitted ->
            ( { model | renaming = Nothing }, Cmd.none, model.renaming |> Maybe.map (\form -> [ RenamePiece form ]) |> Maybe.withDefault [] )

        RenameCancelled ->
            ( { model | renaming = Nothing }, Cmd.none, [] )

        DeletePressed id ->
            ( { model | confirmingDelete = Just id }, Cmd.none, [] )

        DeleteConfirmed id ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [ DeletePiece id ] )

        DeleteCancelled ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [] )

        BadgeMsg badgeMsg ->
            ( model, Cmd.none, [ BadgeChanged badgeMsg ] )


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.main_ [ Attr.class "page page-library" ]
        [ Html.header [ Attr.class "page-header" ]
            [ Html.h1 [] [ Html.text "Library" ]
            , Html.div [ Attr.class "header-actions" ]
                [ InstrumentBadge.view BadgeMsg session.midi badge
                , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add pieces" ]
                , Html.a [ Attr.class "button", Attr.href "/settings" ] [ Html.text "Settings" ]
                ]
            ]
        , Html.input
            [ Attr.class "search", Attr.type_ "search", Attr.placeholder "Search by title or composer", Attr.value model.search, Events.onInput SearchChanged, Attr.attribute "aria-label" "Search pieces" ]
            []
        , pieceList session model
        ]


pieceList : Session -> Model -> Html Msg
pieceList session model =
    case List.filter (Piece.matches model.search) (Piece.sortByRecency session.data.pieces) of
        [] ->
            emptyState session model

        pieces ->
            Html.ul [ Attr.class "piece-list" ] (List.map (pieceItem session model) pieces)


emptyState : Session -> Model -> Html Msg
emptyState session model =
    if List.isEmpty session.data.pieces then
        Html.div [ Attr.class "empty-state" ]
            [ Html.h2 [] [ Html.text "No pieces yet" ]
            , Html.p [] [ Html.text "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device." ]
            , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add your first piece" ]
            ]

    else
        Html.p [ Attr.class "empty-state" ] [ Html.text ("Nothing matches “" ++ model.search ++ "”.") ]


pieceItem : Session -> Model -> Piece -> Html Msg
pieceItem session model piece =
    Html.li [ Attr.class "piece-item" ]
        (case model.renaming of
            Just form ->
                if form.id == piece.id then
                    [ renameForm form ]

                else
                    pieceSummary session model piece

            Nothing ->
                pieceSummary session model piece
        )


pieceSummary : Session -> Model -> Piece -> List (Html Msg)
pieceSummary session model piece =
    let
        attempts =
            Session.attemptsForPiece piece.id session
    in
    [ Html.a [ Attr.class "piece-link", Attr.href ("/piece/" ++ piece.id) ]
        [ Html.span [ Attr.class "piece-title" ] [ Html.text piece.title ]
        , Html.span [ Attr.class "piece-composer" ] [ Html.text piece.composer ]
        ]
    , Html.span [ Attr.class "piece-progress" ]
        [ Html.span [ Attr.class ("mastery mastery-" ++ masteryClass (Mastery.level attempts)) ] [ Html.text (Mastery.label (Mastery.level attempts)) ]
        , Html.span [ Attr.class "piece-time" ] [ Html.text (Format.duration (Mastery.totalDurationMs attempts)) ]
        ]
    , pieceActions model piece
    ]


pieceActions : Model -> Piece -> Html Msg
pieceActions model piece =
    if model.confirmingDelete == Just piece.id then
        Html.span [ Attr.class "piece-actions" ]
            [ Html.span [] [ Html.text "Delete this piece and its progress?" ]
            , Html.button [ Attr.class "button button-danger", Events.onClick (DeleteConfirmed piece.id) ] [ Html.text "Delete" ]
            , Html.button [ Attr.class "button", Events.onClick DeleteCancelled ] [ Html.text "Keep" ]
            ]

    else
        Html.span [ Attr.class "piece-actions" ]
            [ Html.button [ Attr.class "button button-quiet", Events.onClick (RenamePressed piece) ] [ Html.text "Rename" ]
            , Html.button [ Attr.class "button button-quiet", Events.onClick (DeletePressed piece.id) ] [ Html.text "Delete" ]
            ]


renameForm : RenameForm -> Html Msg
renameForm form =
    Html.form [ Attr.class "rename-form", Events.onSubmit RenameSubmitted ]
        [ Html.label [] [ Html.text "Title", Html.input [ Attr.value form.title, Events.onInput (\title -> RenameChanged { form | title = title }) ] [] ]
        , Html.label [] [ Html.text "Composer", Html.input [ Attr.value form.composer, Events.onInput (\composer -> RenameChanged { form | composer = composer }) ] [] ]
        , Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
        , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick RenameCancelled ] [ Html.text "Cancel" ]
        ]


masteryClass : Mastery.Level -> String
masteryClass level =
    case level of
        Mastery.NotPracticed ->
            "none"

        Mastery.Learning ->
            "learning"

        Mastery.Competent ->
            "competent"

        Mastery.Mastered ->
            "mastered"
