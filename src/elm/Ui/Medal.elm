module Ui.Medal exposing (badge, columns, label, onlyEarned, view)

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
    Html.span [ Attr.class "medal-score", Attr.attribute "role" "img", Attr.attribute "aria-label" (label mode score) ]
        [ badge mode earned
        , Html.span [ Attr.classList [ ( "medal-percent", True ), ( "medal-percent-none", score == Nothing ) ], Attr.attribute "aria-hidden" "true" ]
            [ Html.text (Maybe.map (.percent >> Score.percentLabel) score |> Maybe.withDefault "—") ]
        ]


{-| The medal alone, drawn faintly when none has been earned.
-}
badge : Mode -> Maybe Medal -> Html msg
badge mode earned =
    Html.span [ Attr.class ("medal medal-" ++ tierClass earned), Attr.attribute "aria-hidden" "true" ] [ icon mode ]


{-| The medals worth showing, as `Progress.Score.shown` gives them, in two columns: Learn, then Perform.
The Learn column is empty when the Perform score vouches for it, and both show a dash when nothing has been scored.
-}
columns : { learn : Maybe Score, perform : Maybe Score } -> List (Html msg)
columns scores =
    [ case ( scores.learn, scores.perform ) of
        ( Just _, _ ) ->
            view LearnMode scores.learn

        ( Nothing, Nothing ) ->
            view LearnMode Nothing

        ( Nothing, Just _ ) ->
            Html.span [] []
    , view PerformMode scores.perform
    ]


{-| Only the medals actually earned, as `Progress.Score.shown` gives them, with no placeholder for a missing score.
-}
onlyEarned : { learn : Maybe Score, perform : Maybe Score } -> List (Html msg)
onlyEarned scores =
    List.filterMap identity
        [ Maybe.map (Just >> view LearnMode) scores.learn
        , Maybe.map (Just >> view PerformMode) scores.perform
        ]


{-| The mode, the score, and the medal's name, as in "Learn: 88%, Silver", for screen readers.
-}
label : Mode -> Maybe Score -> String
label mode score =
    Attempt.modeLabel mode
        ++ ": "
        ++ (case score of
                Nothing ->
                    "not yet scored"

                Just value ->
                    Score.percentLabel value.percent ++ (Score.medal value |> Maybe.map (\medal -> ", " ++ Score.medalLabel medal) |> Maybe.withDefault "")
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


{-| A graduation cap for Learn and a star for Perform.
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
