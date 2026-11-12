module Page.LibraryModel exposing (Model, Msg(..), init, pagesShown)

{-| The state and messages of the Library, shared by its update and its views.
-}

import Page.LibraryFilters as LibraryFilters
import Page.OwnPieces as OwnPieces
import Route exposing (LibraryQuery)


{-| `own` holds the state of the actions on the user's own pieces.
`paging` counts the pages of the list shown for the query it was made for; any other query starts again at one page.
-}
type alias Model =
    { own : OwnPieces.Model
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
    | OwnMsg OwnPieces.Msg


init : Model
init =
    { own = OwnPieces.init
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
