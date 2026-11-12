module Page.SightReadingOptions exposing (placementOffer, view)

{-| The options of sight-reading training: the daily set size, the tempo, the sources, the level, and the placement.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.SightReading exposing (Msg(..))
import SightReading exposing (SightReading, Sources(..), TempoPreference(..))
import SightReading.Level as Level
import SightReading.Request exposing (Request(..))
import Ui.Aria as Aria


view : SightReading -> Html Msg
view sightReading =
    Html.section [ Attr.class "training-card training-options" ]
        [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Options" ]
        , Html.div [ Attr.class "training-options-grid" ]
            [ segmented "Daily set size" (List.map (\n -> ( String.fromInt n, { sightReading | dailyGoal = n } )) [ 3, 5, 8 ]) sightReading
            , segmented "Tempo" [ ( "Relaxed", { sightReading | tempoPreference = Relaxed } ), ( "As written", { sightReading | tempoPreference = AsWritten } ) ] sightReading
            , segmented "Sources" [ ( "Own pieces only", { sightReading | sources = OwnPieces } ), ( "Own and built-in pieces", { sightReading | sources = OwnAndBuiltIn } ) ] sightReading
            , levelSelect sightReading.level
            ]
        , placementOffer
        ]


{-| A row of buttons, each giving the options a different value; the button whose options match the current ones is shown as chosen.
-}
segmented : String -> List ( String, SightReading ) -> SightReading -> Html Msg
segmented label choices current =
    Html.div [ Attr.class "training-option" ]
        [ Html.span [ Attr.class "training-option-label" ] [ Html.text label ]
        , Html.div [ Attr.class "training-segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" label ]
            (List.map
                (\( choiceLabel, choice ) ->
                    Html.button
                        [ Attr.type_ "button"
                        , Attr.class "training-segment"
                        , Aria.pressed (choice == current)
                        , Events.onClick (OptionsChanged choice)
                        ]
                        [ Html.text choiceLabel ]
                )
                choices
            )
        ]


levelSelect : Int -> Html Msg
levelSelect current =
    Html.label [ Attr.class "training-option" ]
        [ Html.span [ Attr.class "training-option-label" ] [ Html.text "Level" ]
        , Html.select [ Events.onInput (String.toInt >> Maybe.withDefault current >> LevelChosen) ]
            (List.map
                (\n -> Html.option [ Attr.value (String.fromInt n), Attr.selected (n == current) ] [ Html.text (Level.name n) ])
                Level.all
            )
        ]


placementOffer : Html Msg
placementOffer =
    Html.div [ Attr.class "placement-offer" ]
        [ Html.p [] [ Html.text "Not sure? Read one exercise per level, starting at the Initial level, until one goes poorly. You start at the last level that went well." ]
        , Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick (BeginPressed Placement) ] [ Html.text "Take the placement" ]
        ]
