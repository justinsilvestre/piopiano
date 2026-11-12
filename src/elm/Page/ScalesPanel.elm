module Page.ScalesPanel exposing (view)

{-| The scales panel of the sight-reading home: the scales level and the scales and arpeggios offered today, or a button to choose a scales level.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Page.ScaleOffers as ScaleOffers
import Page.ScalesSummary as Summary
import Route exposing (Route(..))
import Scales exposing (Scales)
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
    [ Html.p [] [ Html.a [ Attr.href (Route.toPath ScalesRoute) ] [ Html.text (Summary.levelHeading scales.level) ] ]
    , ScaleOffers.view session scales.level
    ]
