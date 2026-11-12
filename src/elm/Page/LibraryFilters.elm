module Page.LibraryFilters exposing (Model, Msg, Options, init, subscriptions, update, view)

{-| The library's filter chips: what is open on screen and how a tap changes the selection.
The page owns the selection and passes it in; `update` hands back a new selection when one should apply.
-}

import Browser.Events
import Html exposing (Html)
import Json.Decode as Decode exposing (Decoder)
import Library.Facets as Facets exposing (Selection)
import Page.LibraryFilterChip as Chip
import Page.LibraryFiltersModel as LibraryFiltersModel exposing (Msg(..), Panel(..), composerListId)
import Page.LibraryFiltersView as LibraryFiltersView
import Ui.Outside as Outside


{-| Which sheet or list is open, and the text typed in the search over composers.
-}
type alias Model =
    LibraryFiltersModel.Model


type alias Msg =
    LibraryFiltersModel.Msg


{-| What the chips show besides the selection: the count on every chip, how many pieces match and how many collections they belong to, how many of the user's own pieces a chosen grade hides, and whether to offer the Pieces facet.
-}
type alias Options =
    LibraryFiltersModel.Options


init : Model
init =
    { open = Nothing, composerSearch = "", swipeStart = Nothing }


{-| A row of chips per facet on wide screens, and on phones a row of facet buttons that each open a bottom sheet.
Both are rendered; the style sheet shows one of them by the width of the screen.
-}
view : Options -> Selection -> Model -> Html Msg
view =
    LibraryFiltersView.view


{-| The distance in pixels a sheet must be swiped down to close.
-}
swipeToClose : Float
swipeToClose =
    60


update : Msg -> Selection -> Model -> ( Model, Maybe Selection )
update msg selection model =
    case msg of
        ChipPressed chip ->
            ( model, Just (Chip.choose chip selection) )

        ComposerPicked composer ->
            ( closed model, Just { selection | composer = Just composer } )

        HarderPassagesChecked leftOut ->
            ( model, Just { selection | leaveOutHarderPassages = leftOut } )

        FacetCleared facet ->
            ( model, Just (Facets.clear facet selection) )

        ClearAllPressed ->
            ( model, Just Facets.none )

        SheetOpened facet ->
            ( opened (Sheet facet) model, Nothing )

        ComposerListToggled ->
            if model.open == Just ComposerList then
                ( closed model, Nothing )

            else
                ( opened ComposerList model, Nothing )

        ComposerSearchChanged typed ->
            ( { model | composerSearch = typed }, Nothing )

        SwipeStarted y ->
            ( { model | swipeStart = Just y }, Nothing )

        SwipeEnded y ->
            if Maybe.map (\start -> y - start > swipeToClose) model.swipeStart == Just True then
                ( closed model, Nothing )

            else
                ( { model | swipeStart = Nothing }, Nothing )

        Closed ->
            ( closed model, Nothing )


opened : Panel -> Model -> Model
opened panel model =
    { model | open = Just panel, composerSearch = "", swipeStart = Nothing }


closed : Model -> Model
closed model =
    { model | open = Nothing, swipeStart = Nothing }


{-| Closes an open sheet or list on Escape, and the A–Z list of composers on a press outside it.
-}
subscriptions : Model -> Sub Msg
subscriptions model =
    case model.open of
        Just ComposerList ->
            Sub.batch
                [ Browser.Events.onKeyDown (escape Closed)
                , Browser.Events.onMouseDown (Outside.whenOutside "target" composerListId Closed)
                ]

        Just (Sheet _) ->
            Browser.Events.onKeyDown (escape Closed)

        Nothing ->
            Sub.none


escape : msg -> Decoder msg
escape msg =
    Decode.field "key" Decode.string
        |> Decode.andThen
            (\key ->
                if key == "Escape" then
                    Decode.succeed msg

                else
                    Decode.fail key
            )
