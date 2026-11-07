module Ui.KeyLabel exposing (view)

{-| The key of a piece or section as shown to the user, marked when the user chose it.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Score.Key as Key exposing (ChosenKey, Key)


{-| Shows the key to use given the user's choice, if any, and the key the app worked out.
Shows nothing when there is no key.
-}
view : Maybe ChosenKey -> Maybe Key -> Html msg
view chosen workedOut =
    case Key.shown chosen workedOut of
        Just key ->
            Html.span [ Attr.class "key-label" ]
                (Html.text (Key.name key) :: chosenMark chosen)

        Nothing ->
            Html.text ""


chosenMark : Maybe ChosenKey -> List (Html msg)
chosenMark chosen =
    if chosen == Nothing then
        []

    else
        [ Html.text " ", Html.span [ Attr.class "key-chosen" ] [ Html.text "(your choice)" ] ]
