module Page.ScalesPanel exposing (view)

{-| The scales panel of the sight-reading home, links only: the scales level, today's progress, and a button to start or continue today's set, or to choose a scales level.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Page.ScalesSummary as Summary
import Route exposing (Route(..))
import Scales exposing (Scales)
import Scales.Request exposing (Request(..))
import Session exposing (Session)


view : Session -> Html msg
view session =
    Html.section [ Attr.class "settings-group scales-panel" ]
        (Html.h2 [] [ Html.text "Scales and arpeggios" ]
            :: (case session.data.scales of
                    Nothing ->
                        [ Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath ScalesRoute) ] [ Html.text "Choose a scales level" ] ]

                    Just scales ->
                        chosen session scales
               )
        )


chosen : Session -> Scales -> List (Html msg)
chosen session scales =
    let
        progress =
            Summary.progress session.zone session.now scales session.data.scaleAttempts
    in
    [ Html.p [] [ Html.a [ Attr.href (Route.toPath ScalesRoute) ] [ Html.text (Summary.levelHeading scales.level) ] ]
    , if progress.done >= progress.total then
        Html.p [] [ Html.text "Done for today." ]

      else
        Html.p [ Attr.class "today-count" ] [ Html.text (String.fromInt progress.done ++ " of " ++ String.fromInt progress.total ++ " done") ]
    , if progress.done >= progress.total then
        Html.text ""

      else
        Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath (ScalesExerciseRoute DailySet)) ] [ Html.text (Summary.startLabel progress) ]
    ]
