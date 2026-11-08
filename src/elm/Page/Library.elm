module Page.Library exposing (Effect(..), Model, Msg, init, update, view)

{-| The library screen: the user's own pieces followed by the built-in ones, search and filters, import, editing details, and delete.
Built-in pieces cannot be edited or deleted.
-}

import Assistant.Status exposing (Purpose(..), Status(..))
import Bridge.Outgoing as Outgoing
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Detail as Detail
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import Library.Piece as Piece exposing (Piece)
import Page.LibraryDetails as LibraryDetails
import Progress.Mastery as Mastery
import Session exposing (Session)
import Settings.Assistant as Assistant
import SightReading.Standing as Standing
import Time
import Ui.Choice as Choice
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.MasteryLabel as MasteryLabel


type alias Model =
    { search : String
    , genre : Maybe Genre
    , period : Maybe Period
    , editing : Maybe LibraryDetails.Model
    , confirmingDelete : Maybe String
    }


type Msg
    = SearchChanged String
    | GenreChosen (Maybe Genre)
    | PeriodChosen (Maybe Period)
    | ImportPressed
    | EditPressed Piece
    | DetailsMsg LibraryDetails.Msg
    | RetryPressed String
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = EditDetails String Piece.Details
    | DeletePiece String
    | BadgeChanged InstrumentBadge.Msg
    | AskAssistant Purpose String
    | DismissProposals String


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

        BadgeMsg badgeMsg ->
            ( model, Cmd.none, [ BadgeChanged badgeMsg ] )


detailsEffect : LibraryDetails.Effect -> Effect
detailsEffect effect =
    case effect of
        LibraryDetails.Save id details ->
            EditDetails id details

        LibraryDetails.Close id ->
            DismissProposals id

        LibraryDetails.Ask id ->
            AskAssistant Propose id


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
        , sightReadingCard session
        , Html.input
            [ Attr.class "search", Attr.type_ "search", Attr.placeholder "Search by title or composer", Attr.value model.search, Events.onInput SearchChanged, Attr.attribute "aria-label" "Search pieces" ]
            []
        , filters model
        , pieceList session model
        ]


{-| Leads to the sight-reading home, with the level, today's progress, and the streak once training has started.
-}
sightReadingCard : Session -> Html Msg
sightReadingCard session =
    Html.a [ Attr.class "sight-reading-card", Attr.href "/sight-reading" ]
        (case session.data.sightReading of
            Nothing ->
                [ Html.span [ Attr.class "piece-title" ] [ Html.text "Start sight-reading training" ] ]

            Just sightReading ->
                [ Html.span [ Attr.class "piece-title" ] [ Html.text ("Sight-reading · Level " ++ String.fromInt sightReading.level) ]
                , Html.span [ Attr.class "piece-composer" ]
                    [ Html.text
                        (String.fromInt (List.length (Standing.doneToday session.zone session.now session.data.exerciseAttempts))
                            ++ " of "
                            ++ String.fromInt sightReading.dailyGoal
                            ++ " today · "
                            ++ String.fromInt (Standing.streak session.zone session.now sightReading.dailyGoal session.data.exerciseAttempts)
                            ++ "-day streak"
                        )
                    ]
                ]
        )


pieceList : Session -> Model -> Html Msg
pieceList session model =
    let
        shown =
            List.filter (\piece -> Piece.matches model.search piece && Piece.inCategory model.genre model.period piece)

        builtIns =
            shown (sortBuiltIns (List.filter Piece.isBuiltIn (Session.pieces session)))
    in
    Html.div [ Attr.class "library-pieces" ]
        [ ownList session model (shown (Piece.sortByRecency session.data.pieces)) (List.isEmpty builtIns)
        , builtInList session model builtIns
        ]


{-| The user's own pieces that are shown, an invitation to add the first one, or a note that nothing at all matches.
-}
ownList : Session -> Model -> List Piece -> Bool -> Html Msg
ownList session model own noBuiltInShown =
    if List.isEmpty session.data.pieces then
        firstPieceInvitation

    else if List.isEmpty own && noBuiltInShown then
        Html.p [ Attr.class "empty-state" ] [ Html.text "No pieces match the search and filters." ]

    else
        Html.ul [ Attr.class "piece-list" ] (List.map (pieceItem session model) own)


{-| Orders built-in pieces by when they were last opened, and those never opened by title.
-}
sortBuiltIns : List Piece -> List Piece
sortBuiltIns =
    List.sortBy (\piece -> ( negate (Time.posixToMillis piece.lastOpenedAt), piece.title ))


firstPieceInvitation : Html Msg
firstPieceInvitation =
    Html.div [ Attr.class "empty-state" ]
        [ Html.h2 [] [ Html.text "No pieces of your own yet" ]
        , Html.p [] [ Html.text "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device." ]
        , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add your first piece" ]
        ]


builtInList : Session -> Model -> List Piece -> Html Msg
builtInList session model pieces =
    if List.isEmpty pieces then
        Html.text ""

    else
        Html.section [ Attr.class "built-in-pieces", Attr.attribute "aria-labelledby" "built-in-heading" ]
            [ Html.h2 [ Attr.id "built-in-heading" ] [ Html.text "Built-in pieces" ]
            , Html.p [ Attr.class "built-in-note" ] [ Html.text "Public-domain pieces that come with the app." ]
            , Html.ul [ Attr.class "piece-list" ] (List.map (pieceItem session model) pieces)
            ]


pieceItem : Session -> Model -> Piece -> Html Msg
pieceItem session model piece =
    Html.li [ Attr.class "piece-item" ]
        (case model.editing of
            Just form ->
                if form.id == piece.id then
                    [ Html.map DetailsMsg (LibraryDetails.view session piece form) ]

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
    , assistantNote session piece
    , Html.span [ Attr.class "piece-progress" ]
        [ MasteryLabel.view attempts
        , Html.span [ Attr.class "piece-time" ] [ Html.text (Format.duration (Mastery.totalDurationMs attempts)) ]
        ]
    , pieceActions model piece
    ]


pieceActions : Model -> Piece -> Html Msg
pieceActions model piece =
    if Piece.isBuiltIn piece then
        Html.span [ Attr.class "piece-actions" ] [ Html.span [ Attr.class "built-in-tag" ] [ Html.text "Built in" ] ]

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
        [ Choice.view "Genre" (Genre.choices "All genres") model.genre GenreChosen
        , Choice.view "Period" (Period.choices "All periods") model.period PeriodChosen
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
