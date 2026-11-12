module Page.OwnPieceMenu exposing (Config, subscriptions, view)

{-| The ⋯ menu of one of the user's own pieces, with its Edit details and Delete actions.
A press outside the menu or on Escape closes it.
-}

import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Ui.Aria as Aria
import Ui.Outside as Outside


type alias Config msg =
    { id : String
    , title : String
    , isOpen : Bool
    , onToggle : msg
    , onEdit : msg
    , onDelete : msg
    }


view : Config msg -> Html msg
view config =
    Html.div [ Attr.id (menuId config.id), Attr.class "own-menu" ]
        [ Html.button
            [ Attr.type_ "button"
            , Attr.class "own-menu-button"
            , Attr.attribute "aria-label" ("Actions for " ++ config.title)
            , Attr.attribute "aria-haspopup" "menu"
            , Aria.expanded config.isOpen
            , Events.onClick config.onToggle
            ]
            [ Html.text "⋯" ]
        , if config.isOpen then
            Html.div [ Attr.class "own-menu-list", Attr.attribute "role" "menu", Attr.attribute "aria-label" ("Actions for " ++ config.title) ]
                [ item "Edit details" config.onEdit
                , item "Delete" config.onDelete
                ]

          else
            Html.text ""
        ]


item : String -> msg -> Html msg
item label msg =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "own-menu-item"
        , Attr.attribute "role" "menuitem"
        , Events.onClick msg
        ]
        [ Html.text label ]


{-| Sends the message that closes the open menu of the piece with the given id.
-}
subscriptions : String -> msg -> Sub msg
subscriptions id closed =
    Sub.batch
        [ Browser.Events.onKeyDown (Decode.field "key" Decode.string |> Decode.andThen (escape closed))
        , Browser.Events.onMouseDown (Outside.whenOutside "target" (menuId id) closed)
        ]


escape : msg -> String -> Decode.Decoder msg
escape closed key =
    if key == "Escape" then
        Decode.succeed closed

    else
        Decode.fail key


menuId : String -> String
menuId pieceId =
    "own-piece-menu-" ++ pieceId
