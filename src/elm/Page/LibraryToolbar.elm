module Page.LibraryToolbar exposing (sortLabel, view)

{-| The switch between collections and pieces, and the sort menu, over the library's list.
On phones the number of matching pieces shows beside the sort menu, and the switch gets a row of its own.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Sort as Sort exposing (Sort)
import Page.LibraryModel exposing (Msg(..), sortMenuId)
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
        , sortMenu query isMenuOpen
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


sortMenu : LibraryQuery -> Bool -> Html Msg
sortMenu query isOpen =
    Html.div [ Attr.id sortMenuId, Attr.class "library-sort" ]
        [ Html.button
            [ Attr.type_ "button"
            , Attr.class "library-sort-button"
            , Aria.expanded isOpen
            , Attr.attribute "aria-haspopup" "menu"
            , Events.onClick SortMenuToggled
            ]
            [ Html.span [ Attr.class "library-sort-prefix" ] [ Html.text "Sort: " ]
            , Html.text (sortLabel query.sort ++ " ▾")
            ]
        , if isOpen then
            Html.div [ Attr.class "library-sort-menu", Attr.attribute "role" "menu", Attr.attribute "aria-label" "Sort" ]
                (List.map (sortOption query) Sort.all)

          else
            Html.text ""
        ]


sortOption : LibraryQuery -> Sort -> Html Msg
sortOption query sort =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "library-sort-option"
        , Attr.attribute "role" "menuitemradio"
        , Attr.attribute "aria-checked" (boolText (sort == query.sort))
        , Events.onClick (QueryChosen { query | sort = sort })
        ]
        [ Html.text (sortLabel sort) ]


boolText : Bool -> String
boolText value =
    if value then
        "true"

    else
        "false"


{-| The name of a sort as the menu shows it, which says which way grades go.
-}
sortLabel : Sort -> String
sortLabel sort =
    if sort == Sort.Grade then
        "Grade, easiest first"

    else
        Sort.label sort
