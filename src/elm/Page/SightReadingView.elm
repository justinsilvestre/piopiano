module Page.SightReadingView exposing (view)

{-| The view of the sight-reading home.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.SelectionContext exposing (selectionContext)
import Page.SightReading exposing (Model, Msg(..))
import Page.SightReadingHistory as History
import Page.SightReadingLevel as Level
import Page.SightReadingOptions as Options
import Page.SightReadingToday as Today
import Page.TrainingHeader as TrainingHeader
import Session exposing (Session)
import SightReading exposing (SightReading)
import SightReading.Level
import SightReading.Request exposing (Request(..))
import SightReading.Select as Select
import SightReading.Standing as Standing
import Ui.Aria as Aria
import Ui.InstrumentBadge as InstrumentBadge
import Ui.LevelPicker as LevelPicker


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    let
        badgeView =
            InstrumentBadge.view BadgeMsg session.midi badge
    in
    Html.main_ [ Attr.class "page page-training page-sight-reading" ]
        (case session.data.sightReading of
            Nothing ->
                [ TrainingHeader.view "Sight-reading" [ badgeView ], firstVisit ]

            Just sightReading ->
                [ TrainingHeader.view "Sight-reading" [ optionsButton model, badgeView ]
                , if model.optionsOpen then
                    Options.view sightReading

                  else
                    Html.text ""
                , training session model sightReading
                ]
        )


optionsButton : Model -> Html Msg
optionsButton model =
    Html.button [ Attr.type_ "button", Attr.class "button training-options-button", Aria.expanded model.optionsOpen, Events.onClick OptionsToggled ]
        [ Html.span [ Attr.class "icon icon-gear", Attr.attribute "aria-hidden" "true" ] []
        , Html.span [ Attr.class "training-options-label" ] [ Html.text "Options" ]
        ]


firstVisit : Html Msg
firstVisit =
    Html.section [ Attr.class "training-card training-intro" ]
        [ Html.h2 [ Attr.class "training-intro-title" ] [ Html.text "Sight-reading training" ]
        , Html.p [ Attr.class "training-intro-lead" ] [ Html.text "Sight-reading is playing music you have never seen before, at a steady pace, without stopping. Each day you read a few short excerpts from real pieces once through, and the app keeps track of which patterns of notation you read well." ]
        , Html.p [ Attr.class "training-intro-prompt" ] [ Html.text "Choose a level to start at. You can change it at any time." ]
        , LevelPicker.view LevelChosen (List.map levelChoice SightReading.Level.all)
        , Options.placementOffer
        ]


levelChoice : Int -> LevelPicker.Choice
levelChoice level =
    { level = level, name = SightReading.Level.name level, description = SightReading.Level.description level }


{-| Today's set, the level check, and the level beside the history.
-}
training : Session -> Model -> SightReading -> Html Msg
training session model sightReading =
    let
        inReach =
            Select.patternsInReach (selectionContext session)
    in
    Html.div [ Attr.class "training-layout" ]
        [ Html.div [ Attr.class "training-main" ]
            [ Today.view session sightReading
            , levelCheck session inReach
            , Level.view session model inReach sightReading
            ]
        , Html.aside [ Attr.class "training-side", Attr.attribute "aria-label" "History" ]
            [ History.calendar session sightReading
            , History.recent session model
            ]
        ]


levelCheck : Session -> List String -> Html Msg
levelCheck session inReach =
    if Standing.isLevelCheckUnlocked inReach session.data.exercises session.data.exerciseAttempts then
        Html.section [ Attr.class "training-card training-callout" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Level check" ]
            , Html.p [] [ Html.text "You read three new exercises at the full length and difficulty of your level, one after another; with 85% of the notes right and 85% in time on average, you move up a level." ]
            , Html.button [ Attr.type_ "button", Attr.class "button button-primary", Events.onClick (BeginPressed LevelCheck) ] [ Html.text "Take the level check" ]
            ]

    else
        Html.text ""
