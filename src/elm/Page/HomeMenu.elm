module Page.HomeMenu exposing (Option, subscriptions, view)

{-| A button that opens a short list of choices, as in Home's headings. A press outside the list or on Escape closes it.
-}

import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Ui.Aria as Aria
import Ui.Outside as Outside


type alias Option msg =
    { label : String
    , isChosen : Bool
    , onChoose : msg
    }


{-| Shows the menu with the given element id, its button's label, and its options, open or closed.
-}
view : { id : String, label : String, onToggle : msg } -> List (Option msg) -> Bool -> Html msg
view config options isOpen =
    Html.div [ Attr.id config.id, Attr.class "home-menu" ]
        [ Html.button
            [ Attr.type_ "button"
            , Attr.class "home-menu-button"
            , Aria.expanded isOpen
            , Attr.attribute "aria-haspopup" "menu"
            , Events.onClick config.onToggle
            ]
            [ Html.text config.label
            , Html.span [ Attr.class "icon icon-chevron", Attr.attribute "aria-hidden" "true" ] []
            ]
        , if isOpen then
            Html.div [ Attr.class "home-menu-list", Attr.attribute "role" "menu" ] (List.map option options)

          else
            Html.text ""
        ]


option : Option msg -> Html msg
option { label, isChosen, onChoose } =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "home-menu-option"
        , Attr.attribute "role" "menuitemradio"
        , Aria.checked isChosen
        , Events.onClick onChoose
        ]
        [ Html.text label ]


{-| Sends the message that closes the open menu with the given element id.
-}
subscriptions : String -> msg -> Sub msg
subscriptions id onClose =
    Sub.batch
        [ Browser.Events.onKeyDown (Decode.field "key" Decode.string |> Decode.andThen (escape onClose))
        , Browser.Events.onMouseDown (Outside.whenOutside "target" id onClose)
        ]


escape : msg -> String -> Decode.Decoder msg
escape onClose key =
    if key == "Escape" then
        Decode.succeed onClose

    else
        Decode.fail key
