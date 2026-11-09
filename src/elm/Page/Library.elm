module Page.Library exposing (Effect(..), Model, Msg, init, update, view)

{-| The library screen: the user's own pieces and the built-in pieces they have opened, the built-in collections, search and filters, import, editing details, and delete.
While a search or filter is set, it shows the matching pieces instead, the user's own first.
Built-in pieces cannot be edited or deleted.
-}

import Assistant.Status exposing (Purpose(..), Status(..))
import Bridge.Outgoing as Outgoing
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Composer as Composer
import Library.Detail as Detail
import Library.Finder as Finder exposing (Criteria, Order(..))
import Library.Piece as Piece exposing (Piece)
import Page.CollectionList as CollectionList
import Page.LibraryDetails as LibraryDetails
import Page.PieceFinder as PieceFinder
import Page.PieceRow as PieceRow
import Session exposing (Session)
import Settings.Assistant as Assistant
import SightReading.Standing as Standing
import Time
import Ui.InstrumentBadge as InstrumentBadge


type alias Model =
    { finder : Criteria
    , editing : Maybe LibraryDetails.Model
    , confirmingDelete : Maybe String
    }


type Msg
    = FinderMsg PieceFinder.Msg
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
    { finder = Finder.initial RecentFirst, editing = Nothing, confirmingDelete = Nothing }


update : Msg -> Model -> ( Model, Cmd Msg, List Effect )
update msg model =
    case msg of
        FinderMsg finderMsg ->
            ( { model | finder = PieceFinder.update finderMsg model.finder }, Cmd.none, [] )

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
    let
        found =
            PieceRow.lookups session

        builtIns =
            Session.builtInPieces session
    in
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
        , Html.map FinderMsg (PieceFinder.view (finderOptions session found model builtIns) model.finder)
        , if Finder.isNarrowed model.finder then
            matchingList session found model builtIns

          else
            Html.div [ Attr.class "library-pieces" ]
                [ recentList session found model (List.filter (\piece -> Time.posixToMillis piece.lastOpenedAt > 0) builtIns)
                , CollectionList.view found session.collections builtIns
                ]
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


finderOptions : Session -> PieceRow.Lookups -> Model -> List Piece -> PieceFinder.Options
finderOptions session found model builtIns =
    { orders = [ RecentFirst, ByTitle, ByComposer, ByGrade ]
    , composers = Composer.tally (List.map .composer session.data.pieces ++ List.map .composer builtIns)
    , hiddenForUnknownGrade = Finder.hiddenForUnknownGrade found.grades model.finder session.data.pieces
    }


{-| The pieces that match the search and filters, the user's own before the built-in ones.
-}
matchingList : Session -> PieceRow.Lookups -> Model -> List Piece -> Html Msg
matchingList session found model builtIns =
    let
        matching =
            Finder.find found.grades model.finder session.data.pieces ++ Finder.find found.grades model.finder builtIns
    in
    if List.isEmpty matching then
        Html.p [ Attr.class "empty-state" ] [ Html.text "No pieces match the search and filters." ]

    else
        Html.div []
            [ Html.ul [ Attr.class "piece-list", Attr.attribute "aria-label" "Matching pieces" ]
                (List.map (pieceItem session found model) (List.take model.finder.shownCount matching))
            , Html.map FinderMsg (PieceFinder.moreButton (List.length matching) model.finder)
            ]


{-| The user's own pieces and the built-in pieces they have opened, after an invitation to add a first piece when they have none of their own.
-}
recentList : Session -> PieceRow.Lookups -> Model -> List Piece -> Html Msg
recentList session found model openedBuiltIns =
    let
        recent =
            Html.ul [ Attr.class "piece-list", Attr.attribute "aria-label" "Your pieces" ]
                (List.map (pieceItem session found model) (Finder.arrange found.grades model.finder.order (session.data.pieces ++ openedBuiltIns)))
    in
    if List.isEmpty session.data.pieces then
        Html.div [] [ firstPieceInvitation, recent ]

    else
        recent


firstPieceInvitation : Html Msg
firstPieceInvitation =
    Html.div [ Attr.class "empty-state" ]
        [ Html.h2 [] [ Html.text "No pieces of your own yet" ]
        , Html.p [] [ Html.text "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device." ]
        , Html.button [ Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Add your first piece" ]
        ]


pieceItem : Session -> PieceRow.Lookups -> Model -> Piece -> Html Msg
pieceItem session found model piece =
    Html.li [ Attr.class "piece-item" ]
        (case model.editing of
            Just form ->
                if form.id == piece.id then
                    [ Html.map DetailsMsg (LibraryDetails.view session piece form) ]

                else
                    pieceSummary session found model piece

            Nothing ->
                pieceSummary session found model piece
        )


pieceSummary : Session -> PieceRow.Lookups -> Model -> Piece -> List (Html Msg)
pieceSummary session found model piece =
    [ PieceRow.link found piece
    , assistantNote session piece
    , PieceRow.progress found piece
    , pieceActions found model piece
    ]


pieceActions : PieceRow.Lookups -> Model -> Piece -> Html Msg
pieceActions found model piece =
    if Piece.isBuiltIn piece then
        Html.span [ Attr.class "piece-actions" ] [ PieceRow.tag found piece ]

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
