module Ui.Pointer exposing (onMouseEnter, onMouseLeave)

{-| Pointer events that tell a mouse from a touch screen.
-}

import Html
import Html.Events as Events
import Json.Decode as Decode


{-| Sends a message when a mouse pointer comes over the element. On a touch screen, a tap does not send it.
-}
onMouseEnter : msg -> Html.Attribute msg
onMouseEnter =
    onMouse "pointerenter"


{-| Sends a message when a mouse pointer leaves the element and everything inside it. On a touch screen, it is not sent.
-}
onMouseLeave : msg -> Html.Attribute msg
onMouseLeave =
    onMouse "pointerleave"


onMouse : String -> msg -> Html.Attribute msg
onMouse event msg =
    Events.on event
        (Decode.field "pointerType" Decode.string
            |> Decode.andThen
                (\pointerType ->
                    if pointerType == "mouse" then
                        Decode.succeed msg

                    else
                        Decode.fail pointerType
                )
        )
