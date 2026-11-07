module Ui.KeyPicker exposing (fromValue, toValue, view)

{-| A drop-down for choosing the key of a piece or section: the key the app works out, no key, or any
major or minor key.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Score.Key as Key exposing (ChosenKey(..), Key)


{-| Shows the picker with a visible label, the key the app worked out, and the user's current choice.
-}
view : String -> Maybe Key -> Maybe ChosenKey -> (Maybe ChosenKey -> msg) -> Html msg
view label workedOut chosen onChoose =
    Html.label [ Attr.class "key-picker" ]
        [ Html.text label
        , Html.select [ Attr.attribute "aria-label" label, Events.onInput (fromValue (keysFor chosen) >> onChoose) ]
            (option chosen ( "", workedOutLabel workedOut ) :: option chosen ( "none", "No key" ) :: List.map (\key -> option chosen ( Key.name key, Key.name key )) (keysFor chosen))
        ]


option : Maybe ChosenKey -> ( String, String ) -> Html msg
option chosen ( value, label ) =
    Html.option [ Attr.value value, Attr.selected (toValue chosen == value) ] [ Html.text label ]


workedOutLabel : Maybe Key -> String
workedOutLabel workedOut =
    "Worked out by the app" ++ (workedOut |> Maybe.map (\key -> " (" ++ Key.name key ++ ")") |> Maybe.withDefault "")


{-| The keys to offer: every major and minor key, and the chosen key too if it is not one of those.
-}
keysFor : Maybe ChosenKey -> List Key
keysFor chosen =
    case chosen of
        Just (ChoseKey key) ->
            if List.member key Key.choices then
                Key.choices

            else
                Key.choices ++ [ key ]

        _ ->
            Key.choices


{-| The value of the option for a choice: empty for the app's own key, `"none"` for no key, and otherwise the key's name.
-}
toValue : Maybe ChosenKey -> String
toValue chosen =
    case chosen of
        Nothing ->
            ""

        Just ChoseNoKey ->
            "none"

        Just (ChoseKey key) ->
            Key.name key


{-| The choice an option's value stands for, among the given keys. An unknown value stands for the app's own key.
-}
fromValue : List Key -> String -> Maybe ChosenKey
fromValue keys value =
    if value == "none" then
        Just ChoseNoKey

    else
        keys |> List.filter (\key -> Key.name key == value) |> List.head |> Maybe.map ChoseKey
