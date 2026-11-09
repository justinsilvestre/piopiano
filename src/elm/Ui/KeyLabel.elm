module Ui.KeyLabel exposing (view, keyName)

{-| The key of a piece or section as shown to the user, marked when the user chose it.

@docs view, keyName

-}

import Html exposing (Html)
import Html.Attributes as Attr
import Score.Key as Key exposing (ChosenKey(..), Key)


{-| Shows the key to use given the user's choice, if any, and the key the app worked out.
A choice of no key is shown as such; when the app found no key and the user chose none, shows nothing.
-}
view : Maybe ChosenKey -> Maybe Key -> Html msg
view chosen workedOut =
    case keyName chosen workedOut of
        Just name ->
            Html.span [ Attr.class "key-label" ]
                (Html.text name :: chosenMark chosen)

        Nothing ->
            Html.text ""


{-| Names the key to use given the user's choice, if any, and the key the app worked out.
Gives "No key" when the user chose no key, and nothing when the app found no key and the user chose none.
-}
keyName : Maybe ChosenKey -> Maybe Key -> Maybe String
keyName chosen workedOut =
    if chosen == Just ChoseNoKey then
        Just "No key"

    else
        Key.shown chosen workedOut |> Maybe.map Key.name


chosenMark : Maybe ChosenKey -> List (Html msg)
chosenMark chosen =
    if chosen == Nothing then
        []

    else
        [ Html.text " ", Html.span [ Attr.class "key-chosen" ] [ Html.text "(your choice)" ] ]
