module Page.ScalesView exposing (view)

{-| The view of the scales home, `Page.Scales`.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.Scales exposing (Model, Msg(..))
import Route exposing (Route(..))
import Scales.Item as Item
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Scales.Requirements as Requirements
import Session exposing (Session)
import Ui.InstrumentBadge as InstrumentBadge


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge _ =
    Html.main_ [ Attr.class "page page-scales" ]
        (Html.header [ Attr.class "page-header" ]
            [ Html.a [ Attr.class "button button-quiet", Attr.href (Route.toPath SightReadingRoute) ] [ Html.text "← Sight-reading" ]
            , Html.h1 [] [ Html.text "Scales and arpeggios" ]
            , Html.div [ Attr.class "header-actions" ] [ InstrumentBadge.view BadgeMsg session.midi badge ]
            ]
            :: List.map levelButton Level.all
            ++ (case session.data.scales of
                    Just scales ->
                        Html.a [ Attr.class "button", Attr.href (Route.toPath (ScalesExerciseRoute DailySet)) ] [ Html.text "Start" ]
                            :: List.map itemLink (Requirements.forLevel scales.level)

                    Nothing ->
                        []
               )
        )


levelButton : Int -> Html Msg
levelButton level =
    Html.button [ Attr.class "button", Events.onClick (LevelChosen level) ] [ Html.text (Level.name level) ]


itemLink : Item.Item -> Html msg
itemLink item =
    Html.a [ Attr.href (Route.toPath (ScaleItemRoute (Item.id item))) ] [ Html.text (Item.name item) ]
