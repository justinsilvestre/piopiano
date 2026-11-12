module Page.LibraryModel exposing (Model, Msg(..), init, pagesShown, sortMenuId)

{-| The state and messages of the Library, shared by its update and its views.
-}

import Library.Piece exposing (Piece)
import Page.LibraryDetails as LibraryDetails
import Page.LibraryFilters as LibraryFilters
import Route exposing (LibraryQuery)


{-| `paging` counts the pages of the list shown for the query it was made for; any other query starts again at one page.
-}
type alias Model =
    { editing : Maybe LibraryDetails.Model
    , confirmingDelete : Maybe String
    , filters : LibraryFilters.Model
    , sortMenuOpen : Bool
    , paging : { query : Maybe LibraryQuery, pages : Int }
    }


type Msg
    = QueryChosen LibraryQuery
    | FiltersMsg LibraryFilters.Msg
    | SortMenuToggled
    | SortMenuClosed
    | MorePressed LibraryQuery
    | ImportPressed
    | EditPressed Piece
    | DetailsMsg LibraryDetails.Msg
    | RetryPressed String
    | DeletePressed String
    | DeleteConfirmed String
    | DeleteCancelled


init : Model
init =
    { editing = Nothing
    , confirmingDelete = Nothing
    , filters = LibraryFilters.init
    , sortMenuOpen = False
    , paging = { query = Nothing, pages = 1 }
    }


{-| How many pages of the list to show for a query.
-}
pagesShown : LibraryQuery -> Model -> Int
pagesShown query model =
    if model.paging.query == Just query then
        model.paging.pages

    else
        1


{-| The id of the element holding the sort menu and its button. A press outside it closes the menu.
-}
sortMenuId : String
sortMenuId =
    "library-sort-menu"
