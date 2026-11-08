module Ui.Choice exposing (view)

{-| A labelled drop-down for choosing one of several values, or none.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events


{-| Shows the drop-down with a visible label and the given options, each a label and the value it
stands for, in order.
-}
view : String -> List ( String, Maybe a ) -> Maybe a -> (Maybe a -> msg) -> Html msg
view label options selected onChoose =
    let
        indexed =
            List.indexedMap (\index ( optionLabel, value ) -> ( String.fromInt index, optionLabel, value )) options

        chosen index =
            List.filter (\( candidate, _, _ ) -> candidate == index) indexed
                |> List.head
                |> Maybe.andThen (\( _, _, value ) -> value)
    in
    Html.label []
        [ Html.text label
        , Html.select [ Events.onInput (chosen >> onChoose) ]
            (List.map (\( index, optionLabel, value ) -> Html.option [ Attr.value index, Attr.selected (value == selected) ] [ Html.text optionLabel ]) indexed)
        ]
