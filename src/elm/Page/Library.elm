module Page.Library exposing (DetailsForm, Effect(..), Model, Msg, init, update, view)

{-| The library screen: the list of pieces, search and filters, import, editing details, and delete.
-}

import Bridge.Outgoing as Outgoing
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import Library.Piece as Piece exposing (Piece)
import Progress.Mastery as Mastery
import Session exposing (Session)
import Ui.Choice as Choice
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.MasteryLabel as MasteryLabel


type alias Model =
    { search : String
    , genre : Maybe Genre
    , period : Maybe Period
    , editing : Maybe DetailsForm
    , confirmingDelete : Maybe String
    }


type alias DetailsForm =
    { id : String
    , details : Piece.Details
    }


type Msg
    = SearchChanged String
    | GenreChosen (Maybe Genre)
    | PeriodChosen (Maybe Period)
    | ImportPressed
    | EditPressed Piece
    | DetailsChanged Piece.Details
    | DetailsSubmitted
    | EditCancelled
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = EditDetails String Piece.Details
    | DeletePiece String
    | BadgeChanged InstrumentBadge.Msg


init : Model
init =
    { search = "", genre = Nothing, period = Nothing, editing = Nothing, confirmingDelete = Nothing }


update : Msg -> Model -> ( Model, Cmd Msg, List Effect )
update msg model =
    case msg of
        SearchChanged search ->
            ( { model | search = search }, Cmd.none, [] )

        GenreChosen genre ->
            ( { model | genre = genre }, Cmd.none, [] )

        PeriodChosen period ->
            ( { model | period = period }, Cmd.none, [] )

        ImportPressed ->
            ( model, Outgoing.pickScores, [] )

        EditPressed piece ->
            ( { model | editing = Just { id = piece.id, details = { title = piece.title, composer = piece.composer, arranger = piece.arranger, genre = piece.genre, period = piece.period } } }, Cmd.none, [] )

        DetailsChanged details ->
            ( { model | editing = Maybe.map (\form -> { form | details = details }) model.editing }, Cmd.none, [] )

        DetailsSubmitted ->
            ( { model | editing = Nothing }, Cmd.none, model.editing |> Maybe.map (\form -> [ EditDetails form.id form.details ]) |> Maybe.withDefault [] )

        EditCancelled ->
            ( { model | editing = Nothing }, Cmd.none, [] )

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
        , filters model
        , pieceList session model
        ]


pieceList : Session -> Model -> Html Msg
pieceList session model =
    case List.filter (\piece -> Piece.matches model.search piece && Piece.inCategory model.genre model.period piece) (Piece.sortByRecency session.data.pieces) of
        [] ->
            emptyState session

        pieces ->
            Html.ul [ Attr.class "piece-list" ] (List.map (pieceItem session model) pieces)


emptyState : Session -> Html Msg
emptyState session =
    if List.isEmpty session.data.pieces then
        Html.div [ Attr.class "empty-state" ]
            [ Html.h2 [] [ Html.text "No pieces yet" ]
            , Html.p [] [ Html.text "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device." ]
            , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add your first piece" ]
            ]

    else
        Html.p [ Attr.class "empty-state" ] [ Html.text "No pieces match the search and filters." ]


pieceItem : Session -> Model -> Piece -> Html Msg
pieceItem session model piece =
    Html.li [ Attr.class "piece-item" ]
        (case model.editing of
            Just form ->
                if form.id == piece.id then
                    [ detailsForm form.details ]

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
        , Html.span [ Attr.class "piece-composer" ] [ Html.text (people piece) ]
        , Html.span [ Attr.class "piece-category" ] [ Html.text (category piece) ]
        ]
    , Html.span [ Attr.class "piece-progress" ]
        [ MasteryLabel.view attempts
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
            [ Html.button [ Attr.class "button button-quiet", Events.onClick (EditPressed piece) ] [ Html.text "Edit details" ]
            , Html.button [ Attr.class "button button-quiet", Events.onClick (DeletePressed piece.id) ] [ Html.text "Delete" ]
            ]


people : Piece -> String
people piece =
    if String.isEmpty piece.arranger then
        piece.composer

    else
        String.join ", " (List.filter (not << String.isEmpty) [ piece.composer, "arr. " ++ piece.arranger ])


category : Piece -> String
category piece =
    String.join " · " (List.filterMap identity [ Maybe.map Genre.label piece.genre, Maybe.map Period.label piece.period ])


filters : Model -> Html Msg
filters model =
    Html.div [ Attr.class "library-filters" ]
        [ Choice.view "Genre" (genreOptions "All genres") model.genre GenreChosen
        , Choice.view "Period" (periodOptions "All periods" Period.label) model.period PeriodChosen
        ]


detailsForm : Piece.Details -> Html Msg
detailsForm details =
    Html.form [ Attr.class "details-form", Events.onSubmit DetailsSubmitted ]
        [ textField "Title" details.title (\title -> { details | title = title })
        , textField "Composer" details.composer (\composer -> { details | composer = composer })
        , textField "Arranger" details.arranger (\arranger -> { details | arranger = arranger })
        , Choice.view "Genre" (genreOptions "None") details.genre (\genre -> DetailsChanged { details | genre = genre })
        , if details.genre == Nothing || details.genre == Just Genre.Classical then
            Choice.view "Period" (periodOptions "None" Period.describe) details.period (\period -> DetailsChanged { details | period = period })

          else
            Html.text ""
        , Html.div [ Attr.class "button-row" ]
            [ Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
            , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick EditCancelled ] [ Html.text "Cancel" ]
            ]
        ]


textField : String -> String -> (String -> Piece.Details) -> Html Msg
textField name value change =
    Html.label [] [ Html.text name, Html.input [ Attr.value value, Events.onInput (change >> DetailsChanged) ] [] ]


genreOptions : String -> List ( String, Maybe Genre )
genreOptions noneLabel =
    ( noneLabel, Nothing ) :: List.map (\genre -> ( Genre.label genre, Just genre )) Genre.all


periodOptions : String -> (Period -> String) -> List ( String, Maybe Period )
periodOptions noneLabel toLabel =
    ( noneLabel, Nothing ) :: List.map (\period -> ( toLabel period, Just period )) Period.all
