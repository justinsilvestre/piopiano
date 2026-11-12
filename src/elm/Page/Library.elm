module Page.Library exposing (Effect(..), History(..), Model, Msg, init, subscriptions, update, view)

{-| The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
-}

import Assistant.Status exposing (Purpose(..))
import Bridge.Outgoing as Outgoing
import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Json.Decode as Decode
import Library.Facets as Facets
import Library.Piece as Piece
import Library.Sort as Sort
import Page.LibraryDetails as LibraryDetails
import Page.LibraryFilters as LibraryFilters
import Page.LibraryList as LibraryList
import Page.LibraryModel as LibraryModel exposing (Msg(..), pagesShown, sortMenuId)
import Page.LibraryNoResults as NoResults
import Page.LibraryPieceRow as PieceRow
import Page.LibraryToolbar as Toolbar
import Progress.PieceProgress as PieceProgress
import Route exposing (LibraryQuery)
import Session exposing (Session)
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


{-| Closes the open sheet, list, or sort menu on Escape, and the lists that drop down on a press outside them.
-}
subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ LibraryFilters.subscriptions model.filters |> Sub.map FiltersMsg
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
        ]
