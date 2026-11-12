module Ui.StandingMark exposing (Mark(..), view)

{-| How a pattern, scale, or arpeggio stands, shown as a small symbol followed by a label.
-}

import Html exposing (Html)
import Html.Attributes as Attr


{-| `Well` is for what is read well or played well. `NotAvailable` is for what cannot be practiced yet.
-}
type Mark
    = ComingUp
    | WorkedOn
    | Well
    | NotAvailable


view : Mark -> String -> Html msg
view mark label =
    Html.span [ Attr.class ("standing-mark " ++ className mark) ]
        [ Html.span [ Attr.class "standing-mark-symbol", Attr.attribute "aria-hidden" "true" ] []
        , Html.text label
        ]


className : Mark -> String
className mark =
    case mark of
        ComingUp ->
            "standing-coming-up"

        WorkedOn ->
            "standing-worked-on"

        Well ->
            "standing-well"

        NotAvailable ->
            "standing-not-available"
