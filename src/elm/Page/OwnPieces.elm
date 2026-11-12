module Page.OwnPieces exposing (Effect(..), Model, Msg(..), dialog, init, subscriptions, update)

{-| The actions on the user's own pieces wherever they are listed: the ⋯ menu, the edit details dialog, the delete confirmation, and asking the assistant again.
-}

import Assistant.Status exposing (Purpose(..))
import Browser.Dom as Dom
import Html exposing (Html)
import Library.Piece as Piece exposing (Piece)
import Page.EditDetailsDialog as EditDetailsDialog
import Page.LibraryDetails as LibraryDetails
import Page.OwnPieceMenu as OwnPieceMenu
import Session exposing (Session)
import Task


{-| `openMenu` holds the id of the piece whose ⋯ menu is open, and `confirmingDelete` the id of the piece whose deletion waits for confirmation.
-}
type alias Model =
    { editing : Maybe LibraryDetails.Model
    , openMenu : Maybe String
    , confirmingDelete : Maybe String
    }


type Msg
    = MenuToggled String
    | MenuClosed
    | EditPressed Piece
    | DialogFocused
    | DetailsMsg LibraryDetails.Msg
    | RetryPressed String
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled


type Effect
    = EditDetails String Piece.Details
    | DeletePiece String
    | AskAssistant Purpose String
    | DismissProposals String


init : Model
init =
    { editing = Nothing, openMenu = Nothing, confirmingDelete = Nothing }


update : Msg -> Model -> ( Model, Cmd Msg, List Effect )
update msg model =
    case msg of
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


{-| Closes the open ⋯ menu on Escape or a press outside it, and cancels the details dialog on Escape.
-}
subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ case model.openMenu of
            Just id ->
                OwnPieceMenu.subscriptions id MenuClosed

            Nothing ->
                Sub.none
        , if model.editing == Nothing then
            Sub.none

          else
            EditDetailsDialog.subscriptions |> Sub.map DetailsMsg
        ]


{-| The edit details dialog, while a piece is being edited.
-}
dialog : Session -> Model -> Html Msg
dialog session model =
    case model.editing |> Maybe.andThen (\form -> Session.findPiece form.id session |> Maybe.map (Tuple.pair form)) of
        Just ( form, piece ) ->
            EditDetailsDialog.view session piece form |> Html.map DetailsMsg

        Nothing ->
            Html.text ""
