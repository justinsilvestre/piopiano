module Page.HomeTraining exposing (view)

{-| Home's training card: today's sight-reading, and the scales and arpeggios offered today.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Page.ScaleOffers as ScaleOffers
import Route exposing (Route(..))
import Scales.Level as ScalesLevel
import Session exposing (Session)
import SightReading.Level as Level
import SightReading.Standing as Standing


view : Session -> Html msg
view session =
    Html.section [ Attr.class "home-training", Attr.attribute "aria-label" "Training" ]
        [ sightReading session
        , Html.hr [ Attr.class "home-training-divider" ] []
        , scales session
        ]


sightReading : Session -> Html msg
sightReading session =
    case session.data.sightReading of
        Nothing ->
            Html.div [ Attr.class "home-training-part" ]
                [ Html.h2 [ Attr.class "home-training-title" ] [ Html.text "Sight-reading" ]
                , Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath SightReadingRoute) ] [ Html.text "Start sight-reading training" ]
                ]

        Just training ->
            let
                done =
                    List.length (Standing.doneToday session.zone session.now session.data.exerciseAttempts)
            in
            Html.div [ Attr.class "home-training-part" ]
                [ Html.div [ Attr.class "home-training-heading" ]
                    [ Html.h2 [ Attr.class "home-training-title" ] [ Html.text "Sight-reading" ]
                    , Html.span [ Attr.class "home-training-level" ] [ Html.text (Level.name training.level) ]
                    ]
                , pips done training.dailyGoal
                , Html.div [ Attr.class "home-training-heading" ]
                    [ Html.span [] [ Html.text (String.fromInt done ++ " of " ++ String.fromInt training.dailyGoal ++ " today") ]
                    , Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath SightReadingRoute) ] [ Html.text "Continue" ]
                    ]
                ]


{-| One pip for each exercise of the daily goal, filled for those done today.
-}
pips : Int -> Int -> Html msg
pips done goal =
    Html.span [ Attr.class "home-pips", Attr.attribute "aria-hidden" "true" ]
        (List.map (\index -> Html.span [ Attr.classList [ ( "home-pip", True ), ( "home-pip-done", index < done ) ] ] []) (List.range 0 (goal - 1)))


scales : Session -> Html msg
scales session =
    case session.data.scales of
        Nothing ->
            Html.div [ Attr.class "home-training-part" ]
                [ Html.h2 [ Attr.class "home-training-title" ] [ Html.text "Scales and arpeggios" ]
                , Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath ScalesRoute) ] [ Html.text "Choose a scales level" ]
                ]

        Just chosen ->
            Html.div [ Attr.class "home-training-part" ]
                [ Html.div [ Attr.class "home-training-heading" ]
                    [ Html.h2 [ Attr.class "home-training-title" ] [ Html.text "Scales and arpeggios" ]
                    , Html.span [ Attr.class "home-training-level" ] [ Html.text (ScalesLevel.name chosen.level) ]
                    ]
                , ScaleOffers.view session chosen.level
                , Html.a [ Attr.class "home-training-link", Attr.href (Route.toPath ScalesRoute) ] [ Html.text "All scales and arpeggios" ]
                ]
