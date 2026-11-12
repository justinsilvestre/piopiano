module Page.Library exposing (Effect(..), History(..), Model, Msg, init, subscriptions, update, view)

{-| The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
-}

import Assistant.Status exposing (Purpose(..))
import Bridge.Outgoing as Outgoing
import Browser.Dom as Dom
import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Json.Decode as Decode
import Library.Facets as Facets
import Library.Piece as Piece exposing (Piece)
import Library.Sort as Sort
import List.Extra
import Page.EditDetailsDialog as EditDetailsDialog
import Page.LibraryDetails as LibraryDetails
import Page.LibraryFilters as LibraryFilters
import Page.LibraryList as LibraryList
import Page.LibraryModel as LibraryModel exposing (Msg(..), pagesShown, sortMenuId)
import Page.LibraryNoResults as NoResults
import Page.LibraryPieceRow as PieceRow
import Page.LibraryToolbar as Toolbar
import Page.OwnPieceMenu as OwnPieceMenu
import Progress.PieceProgress as PieceProgress
import Route exposing (LibraryQuery)
import Session exposing (Session)
import Task
import Ui.Outside as Outside


type alias Model =
    LibraryModel.Model


type alias Msg =
    LibraryModel.Msg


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
    LibraryModel.init


{-| Updates the Library showing the given query.
-}
update : LibraryQuery -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update query msg model =
    case msg of
        QueryChosen chosen ->
            ( { model | sortMenuOpen = False }, Cmd.none, [ Navigate chosen Push ] )

        FiltersMsg filtersMsg ->
            let
                ( filters, chosen ) =
                    LibraryFilters.update filtersMsg query.selection model.filters
            in
            ( { model | filters = filters }
            , Cmd.none
            , chosen |> Maybe.map (\selection -> [ Navigate { query | selection = selection } Push ]) |> Maybe.withDefault []
            )

        SortMenuToggled ->
            ( { model | sortMenuOpen = not model.sortMenuOpen }, Cmd.none, [] )

        SortMenuClosed ->
            ( { model | sortMenuOpen = False }, Cmd.none, [] )

        MorePressed shownQuery ->
            ( { model | paging = { query = Just shownQuery, pages = pagesShown shownQuery model + 1 } }, Cmd.none, [] )

        ImportPressed ->
            ( model, Outgoing.pickScores, [] )

        MenuToggled id ->
            ( { model | openMenu = toggled id model.openMenu }, Cmd.none, [] )

        MenuClosed ->
            ( { model | openMenu = Nothing }, Cmd.none, [] )

        EditPressed piece ->
            ( { model | editing = Just (LibraryDetails.init piece), openMenu = Nothing }
            , Task.attempt (\_ -> DialogFocused) (Dom.focus EditDetailsDialog.focusId)
            , []
            )

        DialogFocused ->
            ( model, Cmd.none, [] )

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
            ( { model | confirmingDelete = Just id, openMenu = Nothing }, Cmd.none, [] )

        DeleteConfirmed id ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [ DeletePiece id ] )

        DeleteCancelled ->
            ( { model | confirmingDelete = Nothing }, Cmd.none, [] )


toggled : String -> Maybe String -> Maybe String
toggled id open =
    if open == Just id then
        Nothing

    else
        Just id


detailsEffect : LibraryDetails.Effect -> Effect
detailsEffect effect =
    case effect of
        LibraryDetails.Save id details ->
            EditDetails id details

        LibraryDetails.Close id ->
            DismissProposals id

        LibraryDetails.Ask id ->
            AskAssistant Propose id


{-| Closes the open sheet, list, or menu on Escape, and the lists that drop down on a press outside them. Escape also cancels the details dialog.
-}
subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ LibraryFilters.subscriptions model.filters |> Sub.map FiltersMsg
        , case model.openMenu of
            Just id ->
                OwnPieceMenu.subscriptions id MenuClosed

            Nothing ->
                Sub.none
        , if model.editing == Nothing then
            Sub.none

          else
            EditDetailsDialog.subscriptions |> Sub.map DetailsMsg
        , if model.sortMenuOpen then
            Sub.batch
                [ Browser.Events.onKeyDown (Decode.field "key" Decode.string |> Decode.andThen escape)
                , Browser.Events.onMouseDown (Outside.whenOutside "target" sortMenuId SortMenuClosed)
                ]

          else
            Sub.none
        ]


escape : String -> Decode.Decoder Msg
escape key =
    if key == "Escape" then
        Decode.succeed SortMenuClosed

    else
        Decode.fail key


view : Session -> LibraryQuery -> Model -> Html Msg
view session query model =
    let
        library =
            Session.pieces session

        grades =
            Session.pieceGrades session

        index =
            Facets.index session.collections grades library

        matching =
            Facets.matching query.selection index

        counts =
            Facets.counts query.selection index
    in
    Html.main_ [ Attr.class "page page-library" ]
        [ Html.h1 [ Attr.class "visually-hidden" ] [ Html.text "Library" ]
        , LibraryFilters.view
            { counts = counts
            , summary = Facets.summary query.selection index
            , hiddenForUnknownGrade = Facets.hiddenForUnknownGrade query.selection index
            , withSourceFacet = True
            }
            query.selection
            model.filters
            |> Html.map FiltersMsg
        , Toolbar.view query (List.length matching) model.sortMenuOpen
        , if List.isEmpty matching && Facets.isNarrowed query.selection then
            NoResults.view (\selection -> QueryChosen { query | selection = selection })
                query.selection
                counts.grades
                (Facets.relaxations query.selection index)

          else
            let
                progress =
                    PieceProgress.byPiece session.data.attempts
            in
            LibraryList.view
                { session = session, found = PieceRow.context session grades progress, model = model }
                query
                (Sort.lookups session.collections grades progress library)
                matching
        , detailsDialog session library model
        ]


detailsDialog : Session -> List Piece -> Model -> Html Msg
detailsDialog session library model =
    case model.editing of
        Just form ->
            case List.Extra.find (\piece -> piece.id == form.id) library of
                Just piece ->
                    EditDetailsDialog.view session piece form |> Html.map DetailsMsg

                Nothing ->
                    Html.text ""

        Nothing ->
            Html.text ""
