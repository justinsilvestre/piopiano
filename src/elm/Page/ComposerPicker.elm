module Page.ComposerPicker exposing (common, search, view)

{-| Choosing a composer: the most common ones as chips, and every composer from A to Z with a search over the list.
A composer is the name as written in the pieces' details, given with the number of pieces each chip or entry would show.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Composer as Composer
import Page.LibraryFilterChip as Chip
import Ui.Aria as Aria


{-| The given number of composers with the most pieces, from A to Z among equals, then the selected composer if they are not among them.
-}
common : Int -> Maybe String -> List ( String, Int ) -> List ( String, Int )
common size selected composers =
    let
        top =
            composers
                |> List.sortBy (\( composer, count ) -> ( negate count, Composer.sortKey composer ))
                |> List.take size
    in
    case selected of
        Just composer ->
            if List.any (Tuple.first >> (==) composer) top then
                top

            else
                top ++ [ ( composer, countOf composer composers ) ]

        Nothing ->
            top


countOf : String -> List ( String, Int ) -> Int
countOf composer composers =
    List.filter (Tuple.first >> (==) composer) composers
        |> List.head
        |> Maybe.map Tuple.second
        |> Maybe.withDefault 0


{-| The composers from A to Z whose names contain every typed word, ignoring case and accents.
-}
search : String -> List ( String, Int ) -> List ( String, Int )
search typed composers =
    let
        words =
            List.map (Composer.sortKey >> String.trim) (String.words typed)
    in
    composers
        |> List.filter (\( composer, _ ) -> List.all (\word -> String.contains word (Composer.sortKey composer)) words)
        |> List.sortBy (Tuple.first >> Composer.sortKey)


{-| A search field over every composer from A to Z, each with their count. A composer with no matching pieces is dimmed.
-}
view : { onSearch : String -> msg, onChoose : String -> msg } -> String -> Maybe String -> List ( String, Int ) -> Html msg
view handlers typed selected composers =
    Html.div [ Attr.class "composer-picker" ]
        [ Html.input
            [ Attr.type_ "search"
            , Attr.class "composer-picker-search"
            , Attr.placeholder "Search composers"
            , Attr.attribute "aria-label" "Search composers"
            , Attr.value typed
            , Events.onInput handlers.onSearch
            ]
            []
        , Html.ul [ Attr.class "composer-picker-list", Attr.attribute "aria-label" "Composers from A to Z" ]
            (List.map (entry handlers.onChoose selected) (search typed composers))
        ]


entry : (String -> msg) -> Maybe String -> ( String, Int ) -> Html msg
entry onChoose selected ( composer, count ) =
    let
        isSelected =
            selected == Just composer
    in
    Html.li []
        [ Html.button
            [ Attr.type_ "button"
            , Attr.class "composer-picker-entry"
            , Aria.pressed isSelected
            , Attr.disabled (count == 0 && not isSelected)
            , Events.onClick (onChoose composer)
            , Attr.attribute "aria-label" (Chip.accessibleName (Composer.listed composer) count)
            ]
            [ Html.span [] [ Html.text (Composer.listed composer) ]
            , Html.span [ Attr.class "filter-count" ] [ Html.text (Chip.thousands count) ]
            ]
        ]
