module Page.LibrarySortMenu exposing (sortLabel, subscriptions, view)

{-| The menu that chooses the order of the library's list, also used on a collection's page.
-}

import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Library.Sort as Sort exposing (Sort)
import Ui.Aria as Aria
import Ui.Outside as Outside


view : { onToggle : msg, onChoose : Sort -> msg } -> Sort -> Bool -> Html msg
view msgs current isOpen =
    Html.div [ Attr.id menuId, Attr.class "library-sort" ]
        [ Html.button
            [ Attr.type_ "button"
            , Attr.class "library-sort-button"
            , Aria.expanded isOpen
            , Attr.attribute "aria-haspopup" "menu"
            , Events.onClick msgs.onToggle
            ]
            [ Html.span [ Attr.class "library-sort-prefix" ] [ Html.text "Sort: " ]
            , Html.text (sortLabel current)
            , Html.span [ Attr.class "icon icon-chevron", Attr.attribute "aria-hidden" "true" ] []
            ]
        , if isOpen then
            Html.div [ Attr.class "library-sort-menu", Attr.attribute "role" "menu", Attr.attribute "aria-label" "Sort" ]
                (List.map (option msgs.onChoose current) Sort.all)

          else
            Html.text ""
        ]


option : (Sort -> msg) -> Sort -> Sort -> Html msg
option onChoose current sort =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "library-sort-option"
        , Attr.attribute "role" "menuitemradio"
        , Attr.attribute "aria-checked" (boolText (sort == current))
        , Events.onClick (onChoose sort)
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


{-| Closes the open menu on Escape and on a press outside it.
-}
subscriptions : msg -> Bool -> Sub msg
subscriptions onClose isOpen =
    if isOpen then
        Sub.batch
            [ Browser.Events.onKeyDown
                (Decode.field "key" Decode.string
                    |> Decode.andThen
                        (\key ->
                            if key == "Escape" then
                                Decode.succeed onClose

                            else
                                Decode.fail key
                        )
                )
            , Browser.Events.onMouseDown (Outside.whenOutside "target" menuId onClose)
            ]

    else
        Sub.none


menuId : String
menuId =
    "library-sort-menu"
