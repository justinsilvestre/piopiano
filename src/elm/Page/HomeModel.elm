module Page.HomeModel exposing (Menu(..), Model, Msg(..), init)

{-| The state and messages of Home, shared by its update and its views.
-}

import Library.HomeList exposing (HomeList)
import Page.OwnPieces as OwnPieces
import Settings exposing (SuggestionGrade)


{-| `own` holds the state of the actions on the user's own pieces, and `pages` how many pages of the pieces list are shown.
-}
type alias Model =
    { own : OwnPieces.Model
    , openMenu : Maybe Menu
    , pages : Int
    }


{-| The menus in Home's headings: the one choosing the pieces list, and the one choosing the grade of the suggestions.
-}
type Menu
    = ListMenu
    | GradeMenu


type Msg
    = OwnMsg OwnPieces.Msg
    | MenuToggled Menu
    | MenuClosed
    | ListChosen HomeList
    | GradeChosen SuggestionGrade
    | MorePressed
    | ImportPressed


init : Model
init =
    { own = OwnPieces.init, openMenu = Nothing, pages = 1 }
