module Page.AppHeader exposing (Msg(..), Place(..), view)

{-| The header of Home, the Library, and a collection's page: the switch between Home and the Library, the search, the keyboard status, and Settings.
On phones the switch becomes a bar of tabs along the bottom of the screen.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Midi
import Route exposing (LibraryQuery, Route(..))
import Ui.InstrumentBadge as InstrumentBadge


{-| Where the header is shown. A collection's page belongs to the Library.
-}
type Place
    = AtHome
    | AtLibrary
    | AtCollection


type Msg
    = SearchTyped String
    | BadgeMsg InstrumentBadge.Msg


{-| `libraryQuery` is the query the Library was last shown with, which the Library tab returns to.
-}
view : Midi.State -> InstrumentBadge.State -> Place -> LibraryQuery -> Html Msg
view midi badge place libraryQuery =
    Html.header [ Attr.class "app-header" ]
        [ Html.a [ Attr.class "app-brand", Attr.href "/" ]
            [ Html.span [ Attr.class "app-brand-accent" ] [ Html.text "pio" ], Html.text "piano" ]
        , tabs place libraryQuery
        , searchField
            (if place == AtLibrary then
                libraryQuery.selection.search

             else
                ""
            )
        , InstrumentBadge.view BadgeMsg midi badge
        , Html.a [ Attr.class "app-settings", Attr.href "/settings", Attr.title "Settings", Attr.attribute "aria-label" "Settings" ]
            [ Html.span [ Attr.class "icon icon-gear", Attr.attribute "aria-hidden" "true" ] [] ]
        ]


tabs : Place -> LibraryQuery -> Html msg
tabs place libraryQuery =
    let
        ( atHome, atLibrary ) =
            currentMarks place
    in
    Html.nav [ Attr.class "app-tabs", Attr.attribute "aria-label" "Views" ]
        [ tab "/" "Home" atHome
        , tab (Route.toPath (LibraryRoute libraryQuery)) "Library" atLibrary
        ]


{-| The `aria-current` value of the Home and Library tabs. On a collection's page the Library tab is marked as the section the page belongs to, not as the page itself.
-}
currentMarks : Place -> ( Maybe String, Maybe String )
currentMarks place =
    case place of
        AtHome ->
            ( Just "page", Nothing )

        AtLibrary ->
            ( Nothing, Just "page" )

        AtCollection ->
            ( Nothing, Just "true" )


tab : String -> String -> Maybe String -> Html msg
tab path name marking =
    Html.a
        (Attr.class "app-tab"
            :: Attr.href path
            :: (marking |> Maybe.map (Attr.attribute "aria-current" >> List.singleton) |> Maybe.withDefault [])
        )
        [ Html.text name ]


searchField : String -> Html Msg
searchField search =
    Html.input
        [ Attr.class "app-search"
        , Attr.type_ "search"
        , Attr.placeholder "Search titles and composers"
        , Attr.attribute "aria-label" "Search titles and composers"
        , Attr.value search
        , Events.onInput SearchTyped
        ]
        []
