module Ui.MasteryLabel exposing (view)

{-| The label naming how well a piece or section has been learned, colored by its level.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Progress.Attempt exposing (Attempt)
import Progress.Mastery as Mastery


view : List Attempt -> Html msg
view attempts =
    let
        level =
            Mastery.level attempts
    in
    Html.span [ Attr.class ("mastery mastery-" ++ levelClass level) ] [ Html.text (Mastery.label level) ]


levelClass : Mastery.Level -> String
levelClass level =
    case level of
        Mastery.NotPracticed ->
            "none"

        Mastery.Learning ->
            "learning"

        Mastery.Competent ->
            "competent"

        Mastery.Mastered ->
            "mastered"
