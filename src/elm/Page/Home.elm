module Page.Home exposing (view)

{-| The first screen: today's sight-reading, the scales, and a way into the Library.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Route exposing (Route(..))
import Session exposing (Session)
import SightReading.Standing as Standing


view : Session -> Html msg
view session =
    Html.main_ [ Attr.class "page page-home" ]
        [ Html.h1 [ Attr.class "visually-hidden" ] [ Html.text "Home" ]
        , sightReadingCard session
        , Html.p [ Attr.class "button-row" ]
            [ Html.a [ Attr.class "button", Attr.href (Route.toPath ScalesRoute) ] [ Html.text "Scales and arpeggios" ]
            , Html.a [ Attr.class "button", Attr.href (Route.toPath (LibraryRoute Route.defaultQuery)) ] [ Html.text "Browse the library" ]
            ]
        ]


{-| Leads to the sight-reading home, with the level, today's progress, and the streak once training has started.
-}
sightReadingCard : Session -> Html msg
sightReadingCard session =
    Html.a [ Attr.class "sight-reading-card", Attr.href "/sight-reading" ]
        (case session.data.sightReading of
            Nothing ->
                [ Html.span [ Attr.class "piece-title" ] [ Html.text "Start sight-reading training" ] ]

            Just sightReading ->
                [ Html.span [ Attr.class "piece-title" ] [ Html.text ("Sight-reading · Level " ++ String.fromInt sightReading.level) ]
                , Html.span [ Attr.class "piece-composer" ]
                    [ Html.text
                        (String.fromInt (List.length (Standing.doneToday session.zone session.now session.data.exerciseAttempts))
                            ++ " of "
                            ++ String.fromInt sightReading.dailyGoal
                            ++ " today · "
                            ++ String.fromInt (Standing.streak session.zone session.now sightReading.dailyGoal session.data.exerciseAttempts)
                            ++ "-day streak"
                        )
                    ]
                ]
        )
