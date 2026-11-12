module Ui.ScorePair exposing (Scores, shownModes, sideBySide, stacked)

{-| A piece's Learn and Perform scores in a list, each with its mode above the medal and percentage.
Medal names are left out of sight; they show on hover and are read out by screen readers.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Progress.Attempt as Attempt exposing (Mode(..))
import Progress.Score as Score exposing (Score)
import Ui.Medal as Medal


{-| The scores as `Progress.Score.shown` gives them.
-}
type alias Scores =
    { learn : Maybe Score, perform : Maybe Score }


{-| The two scores side by side, Perform always in the second column, as in a Library row.
-}
sideBySide : Scores -> Html msg
sideBySide scores =
    Html.span [ Attr.class "score-pair score-pair-side" ] (List.map item (shownModes scores))


{-| The two scores one above the other, as on a Home card.
-}
stacked : Scores -> Html msg
stacked scores =
    Html.span [ Attr.class "score-pair score-pair-stacked" ] (List.map item (shownModes scores))


{-| The modes to show, each with its score if it has one. Learn is left out when the Perform score vouches for it.
-}
shownModes : Scores -> List ( Mode, Maybe Score )
shownModes scores =
    case ( scores.learn, scores.perform ) of
        ( Nothing, Just _ ) ->
            [ ( PerformMode, scores.perform ) ]

        _ ->
            [ ( LearnMode, scores.learn ), ( PerformMode, scores.perform ) ]


item : ( Mode, Maybe Score ) -> Html msg
item ( mode, score ) =
    let
        earned =
            Maybe.andThen Score.medal score
    in
    Html.span
        ([ Attr.class ("score-item score-item-" ++ modeClass mode)
         , Attr.attribute "role" "img"
         , Attr.attribute "aria-label" (Medal.label mode score)
         ]
            ++ (earned |> Maybe.map (Score.medalLabel >> Attr.title >> List.singleton) |> Maybe.withDefault [])
        )
        [ Html.span [ Attr.class "score-mode", Attr.attribute "aria-hidden" "true" ] [ Html.text (Attempt.modeLabel mode) ]
        , Html.span [ Attr.class "score-value", Attr.attribute "aria-hidden" "true" ]
            [ Medal.badge mode earned
            , Html.span [ Attr.classList [ ( "medal-percent", True ), ( "medal-percent-none", score == Nothing ) ] ]
                [ Html.text (Maybe.map (.percent >> Score.percentLabel) score |> Maybe.withDefault "—") ]
            ]
        ]


modeClass : Mode -> String
modeClass mode =
    case mode of
        LearnMode ->
            "learn"

        PerformMode ->
            "perform"
