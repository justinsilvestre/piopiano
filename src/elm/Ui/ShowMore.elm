module Ui.ShowMore exposing (view)

{-| The end of a list shown a page at a time: a "Show more" button beside how much of the list is shown, as in "Showing 6 of 10 pieces".
Nothing shows once the whole list does.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events


{-| `plural` names what the list holds, as in "pieces" or "collections".
-}
view : msg -> String -> { shown : Int, total : Int } -> Html msg
view onPress plural { shown, total } =
    if total > shown then
        Html.div [ Attr.class "show-more" ]
            [ Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick onPress ] [ Html.text "Show more" ]
            , Html.span [ Attr.class "show-more-count" ]
                [ Html.text ("Showing " ++ String.fromInt shown ++ " of " ++ String.fromInt total ++ " " ++ plural) ]
            ]

    else
        Html.text ""
