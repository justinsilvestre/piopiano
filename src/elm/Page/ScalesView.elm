module Page.ScalesView exposing (view)

{-| The view of the scales home, `Page.Scales`.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.ScaleOffers as ScaleOffers
import Page.Scales exposing (Msg(..))
import Page.ScalesLevel as ScalesLevel
import Page.TrainingHeader as TrainingHeader
import Route exposing (Route(..))
import Scales exposing (Scales)
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Scales.Requirements as Requirements
import Scales.Standing as Standing
import Scales.Unjudged as Unjudged
import Session exposing (Session)
import Ui.InstrumentBadge as InstrumentBadge
import Ui.LevelPicker as LevelPicker


view : Session -> InstrumentBadge.State -> Html Msg
view session badge =
    Html.main_ [ Attr.class "page page-training page-scales" ]
        [ TrainingHeader.view "Scales and arpeggios" [ InstrumentBadge.view BadgeMsg session.midi badge ]
        , case session.data.scales of
            Nothing ->
                firstVisit

            Just scales ->
                training session scales
        ]


firstVisit : Html Msg
firstVisit =
    Html.section [ Attr.class "training-card training-intro" ]
        [ Html.h2 [ Attr.class "training-intro-title" ] [ Html.text "Scales and arpeggios training" ]
        , Html.p [ Attr.class "training-intro-lead" ] [ Html.text "Scales and arpeggios are played from memory, up and back down, in time with a click. The app offers you a few of them at a time to choose from. You learn each one from its score first, then play it from memory, and the app keeps track of which ones you play well." ]
        , Html.p [ Attr.class "training-intro-prompt" ] [ Html.text "Choose a level to start at. You can change it at any time." ]
        , LevelPicker.view LevelChosen (List.map levelChoice Level.all)
        ]


levelChoice : Int -> LevelPicker.Choice
levelChoice level =
    { level = level, name = Level.name level, description = Level.description level }


{-| What to practice now and the level's scales and arpeggios, beside the level check, what is not judged, and the level's setting.
-}
training : Session -> Scales -> Html Msg
training session scales =
    Html.div [ Attr.class "training-layout" ]
        [ Html.div [ Attr.class "training-main" ]
            [ practiceNow session scales
            , ScalesLevel.view session scales
            ]
        , Html.aside [ Attr.class "training-side", Attr.attribute "aria-label" "Level check and level setting" ]
            [ levelCheck session scales
            , unjudged scales.level
            , levelSelect scales.level
            ]
        ]


practiceNow : Session -> Scales -> Html Msg
practiceNow session scales =
    Html.section [ Attr.class "training-card" ]
        [ Html.div [ Attr.class "training-card-head" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Practice now" ]
            , Html.p [ Attr.class "training-card-lead" ] [ Html.text "Here's what to practice today, in any order you like." ]
            ]
        , ScaleOffers.view session scales.level
        ]


levelCheck : Session -> Scales -> Html Msg
levelCheck session scales =
    if Standing.isCheckUnlocked session.zone (Requirements.forLevel scales.level) session.data.scaleAttempts then
        Html.section [ Attr.class "training-card training-callout" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Level check" ]
            , Html.p [] [ Html.text "You play one example of each kind of scale and arpeggio of your level from memory, one after another. If you play them all well, you move up a level." ]
            , Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath (ScalesExerciseRoute LevelCheck)) ] [ Html.text "Take the level check" ]
            ]

    else
        Html.section [ Attr.class "training-card training-locked" ]
            [ Html.h2 [ Attr.class "training-card-title" ]
                [ Html.span [ Attr.class "icon icon-lock", Attr.attribute "aria-hidden" "true" ] []
                , Html.text "Level check"
                ]
            , Html.p [] [ Html.text "Play every scale and arpeggio of your level well to unlock the level check." ]
            ]


unjudged : Int -> Html Msg
unjudged atLevel =
    case Unjudged.forLevel atLevel of
        [] ->
            Html.text ""

        omitted ->
            Html.section [ Attr.class "training-card training-footnote" ]
                [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Not judged" ]
                , Html.p [] [ Html.text ("These are part of ABRSM's " ++ gradeName atLevel ++ " scales and arpeggios, but the app does not judge them.") ]
                , Html.ul [] (List.map (\{ requirement, reason } -> Html.li [] [ Html.strong [] [ Html.text requirement ], Html.text (": " ++ reason) ]) omitted)
                ]


{-| The name of the ABRSM grade that a level follows.
-}
gradeName : Int -> String
gradeName atLevel =
    if atLevel == 0 then
        "Initial Grade"

    else
        "Grade " ++ String.fromInt atLevel


levelSelect : Int -> Html Msg
levelSelect current =
    Html.section [ Attr.class "training-card" ]
        [ Html.label [ Attr.class "training-option" ]
            [ Html.span [ Attr.class "training-option-label" ] [ Html.text "Level" ]
            , Html.select [ Events.onInput (String.toInt >> Maybe.withDefault current >> LevelChosen) ]
                (List.map
                    (\n -> Html.option [ Attr.value (String.fromInt n), Attr.selected (n == current) ] [ Html.text (Level.name n) ])
                    Level.all
                )
            ]
        , Html.p [ Attr.class "training-card-lead" ] [ Html.text "You keep your progress on every scale and arpeggio when you change level." ]
        ]
