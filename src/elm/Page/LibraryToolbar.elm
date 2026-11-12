module Page.LibraryToolbar exposing (view)

{-| The switch between collections and pieces, and the sort menu, over the library's list.
On phones the number of matching pieces shows beside the sort menu, and the switch gets a row of its own.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.LibraryModel exposing (Msg(..))
import Page.LibrarySortMenu as SortMenu
import Route exposing (LibraryQuery, ListView(..))
import Ui.Aria as Aria
import Ui.Format as Format


view : LibraryQuery -> Int -> Bool -> Html Msg
view query count isMenuOpen =
    Html.div [ Attr.class "library-toolbar" ]
        [ Html.span [ Attr.class "library-toolbar-count", Attr.attribute "aria-hidden" "true" ]
            [ Html.text (Format.quantity count "piece" "pieces") ]
        , Html.div [ Attr.class "library-switch", Attr.attribute "role" "group", Attr.attribute "aria-label" "Show as" ]
            [ switchButton query CollectionsView "Collections"
            , switchButton query PiecesView "Pieces"
            ]
        , SortMenu.view
            { onToggle = SortMenuToggled, onChoose = \sort -> QueryChosen { query | sort = sort } }
            query.sort
            isMenuOpen
        ]


switchButton : LibraryQuery -> ListView -> String -> Html Msg
switchButton query listView label =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "library-switch-option"
        , Aria.pressed (query.view == listView)
        , Events.onClick (QueryChosen { query | view = listView })
        ]
        [ Html.text label ]
