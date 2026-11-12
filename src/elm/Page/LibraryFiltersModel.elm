module Page.LibraryFiltersModel exposing (Model, Msg(..), Options, Panel(..), composerListId)

{-| The state and messages of the library's filter chips, shared by their update and their views.
-}

import Library.Facets as Facets exposing (Facet)
import Page.LibraryFilterChip exposing (Chip)


type alias Options =
    { counts : Facets.Counts
    , summary : { pieces : Int, collections : Int }
    , hiddenForUnknownGrade : Int
    , withSourceFacet : Bool
    }


{-| `swipeStart` is where a touch on a sheet began, measured down from the top of the screen.
-}
type alias Model =
    { open : Maybe Panel
    , composerSearch : String
    , swipeStart : Maybe Float
    }


{-| A facet's bottom sheet on phones, or the A–Z list of composers on wide screens.
-}
type Panel
    = Sheet Facet
    | ComposerList


type Msg
    = ChipPressed Chip
    | ComposerPicked String
    | HarderPassagesChecked Bool
    | FacetCleared Facet
    | ClearAllPressed
    | SheetOpened Facet
    | ComposerListToggled
    | ComposerSearchChanged String
    | SwipeStarted Float
    | SwipeEnded Float
    | Closed


{-| The id of the element that holds the A–Z list of composers and the button that opens it. A press outside it closes the list.
-}
composerListId : String
composerListId =
    "composer-list"
