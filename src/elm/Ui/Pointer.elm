module Ui.Pointer exposing (onMouseEnter)

{-| Pointer events that tell a mouse from a touch screen.
-}

import Html
import Html.Events as Events
import Json.Decode as Decode


{-| Sends a message when a mouse pointer comes over the element. On a touch screen, a tap does not send it.
-}
onMouseEnter : msg -> Html.Attribute msg
onMouseEnter msg =
    Events.on "pointerenter"
        (Decode.field "pointerType" Decode.string
            |> Decode.andThen
                (\pointerType ->
                    if pointerType == "mouse" then
                        Decode.succeed msg

                    else
                        Decode.fail pointerType
                )
        )
