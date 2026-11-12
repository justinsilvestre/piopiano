module Ui.Medal exposing (view)

{-| A Learn or Perform medal with its score, as in "Learn: 88%, Silver".
Learn and Perform medals share a shape and differ only by the icon in their middle.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Progress.Attempt as Attempt exposing (Mode(..))
import Progress.Score as Score exposing (Medal(..), Score)


{-| The medal earned by a score, followed by the score, or a dash without one.
-}
view : Mode -> Maybe Score -> Html msg
view mode score =
    let
        earned =
            Maybe.andThen Score.medal score
    in
    Html.span [ Attr.class "medal-score", Attr.attribute "role" "img", Attr.attribute "aria-label" (accessibleLabel mode score earned) ]
        [ badge mode earned
        , Html.span [ Attr.classList [ ( "medal-percent", True ), ( "medal-percent-none", score == Nothing ) ], Attr.attribute "aria-hidden" "true" ]
            [ Html.text (Maybe.map (.percent >> Score.percentLabel) score |> Maybe.withDefault "—") ]
        ]


{-| The medal alone, drawn faintly when none has been earned.
-}
badge : Mode -> Maybe Medal -> Html msg
badge mode earned =
    Html.span [ Attr.class ("medal medal-" ++ tierClass earned), Attr.attribute "aria-hidden" "true" ] [ icon mode ]


accessibleLabel : Mode -> Maybe Score -> Maybe Medal -> String
accessibleLabel mode score earned =
    Attempt.modeLabel mode
        ++ ": "
        ++ (case score of
                Nothing ->
                    "not yet scored"

                Just value ->
                    Score.percentLabel value.percent ++ (Maybe.map (\medal -> ", " ++ Score.medalLabel medal) earned |> Maybe.withDefault "")
           )


tierClass : Maybe Medal -> String
tierClass earned =
    case earned of
        Nothing ->
            "none"

        Just Bronze ->
            "bronze"

        Just Silver ->
            "silver"

        Just Gold ->
            "gold"

        Just Perfect ->
            "perfect"


{-| An open book for Learn and a stage curtain for Perform.
-}
icon : Mode -> Html msg
icon mode =
    Html.span
        [ Attr.class
            (case mode of
                LearnMode ->
                    "medal-icon medal-icon-learn"

                PerformMode ->
                    "medal-icon medal-icon-perform"
            )
        ]
        []
