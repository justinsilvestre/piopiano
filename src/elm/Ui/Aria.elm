module Ui.Aria exposing (checked, expanded, pressed)

{-| ARIA attributes for controls that switch something on and off.
-}

import Html
import Html.Attributes as Attr


{-| Marks a toggle button as on or off.
-}
pressed : Bool -> Html.Attribute msg
pressed on =
    Attr.attribute "aria-pressed" (boolString on)


{-| Marks a button as having its menu or panel open or closed.
-}
expanded : Bool -> Html.Attribute msg
expanded open =
    Attr.attribute "aria-expanded" (boolString open)


{-| Marks a choice in a menu as the chosen one or not.
-}
checked : Bool -> Html.Attribute msg
checked on =
    Attr.attribute "aria-checked" (boolString on)


boolString : Bool -> String
boolString value =
    if value then
        "true"

    else
        "false"
