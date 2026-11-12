module Page.ScalesView exposing (view)

{-| The view of the scales home, `Page.Scales`.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.Scales exposing (Msg(..))
import Page.ScalesSummary as Summary
import Route exposing (Route(..))
import Scales exposing (Scales)
import Scales.Item as Item exposing (Item)
import Scales.Kind as Kind exposing (Kind)
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Scales.Requirements as Requirements
import Scales.Standing as Standing exposing (Standing(..))
import Scales.Unjudged as Unjudged
import Session exposing (Session)
import Ui.InstrumentBadge as InstrumentBadge


view : Session -> InstrumentBadge.State -> Html Msg
view session badge =
    Html.main_ [ Attr.class "page page-scales" ]
        (Html.header [ Attr.class "page-header" ]
            [ Html.a [ Attr.class "button button-quiet", Attr.href (Route.toPath SightReadingRoute) ] [ Html.text "← Sight-reading" ]
            , Html.h1 [] [ Html.text "Scales and arpeggios" ]
            , Html.div [ Attr.class "header-actions" ] [ InstrumentBadge.view BadgeMsg session.midi badge ]
            ]
            :: (case session.data.scales of
                    Nothing ->
                        [ firstVisit ]

                    Just scales ->
                        [ today session scales
                        , level session scales
                        , levelCheck session scales
                        , unjudged scales.level
                        , levelSelect scales.level
                        ]
               )
        )


firstVisit : Html Msg
firstVisit =
    Html.section [ Attr.class "settings-group" ]
        [ Html.h2 [] [ Html.text "Scales and arpeggios training" ]
        , Html.p [] [ Html.text "Scales and arpeggios are played from memory, up and back down, in time with a click. Each day you play a few of them, and the app keeps track of which ones you play well." ]
        , Html.p [] [ Html.text "Choose a level to start at. You can change it at any time." ]
        , Html.ol [ Attr.class "level-list" ] (List.map levelChoice Level.all)
        ]


levelChoice : Int -> Html Msg
levelChoice n =
    Html.li []
        [ Html.button [ Attr.class "button level-choice", Events.onClick (LevelChosen n) ]
            [ Html.strong [] [ Html.text (Level.name n) ]
            , Html.span [] [ Html.text (Level.description n) ]
            ]
        ]



-- TODAY


today : Session -> Scales -> Html Msg
today session scales =
    let
        progress =
            Summary.progress session.zone session.now scales session.data.scaleAttempts
    in
    Html.section [ Attr.class "settings-group" ]
        [ Html.h2 [] [ Html.text "Today" ]
        , if progress.done >= progress.total then
            Html.p [] [ Html.text "Done for today." ]

          else
            Html.p [ Attr.class "today-count" ] [ Html.text (String.fromInt progress.done ++ " of " ++ String.fromInt progress.total ++ " done") ]
        , if progress.done >= progress.total then
            Html.text ""

          else
            Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath (ScalesExerciseRoute DailySet)) ] [ Html.text (Summary.startLabel progress) ]
        ]



-- LEVEL


level : Session -> Scales -> Html Msg
level session scales =
    Html.section [ Attr.class "settings-group" ]
        (Html.h2 [] [ Html.text (Summary.levelHeading scales.level) ]
            :: Html.p [] [ Html.text (Level.description scales.level) ]
            :: List.concatMap (kindGroup session) (Summary.groupByFirstKind (Requirements.forLevel scales.level))
        )


kindGroup : Session -> ( Kind, List Item ) -> List (Html Msg)
kindGroup session ( kind, items ) =
    [ Html.h3 [] [ Html.text (Kind.name kind) ]
    , Html.div [ Attr.class "pattern-grid" ] (List.map (itemChip session) items)
    ]


itemChip : Session -> Item -> Html Msg
itemChip session item =
    let
        itemStanding =
            Standing.standing session.zone (Item.id item) session.data.scaleAttempts
    in
    Html.a
        [ Attr.class ("pattern-chip " ++ standingClass itemStanding)
        , Attr.href (Route.toPath (ScaleItemRoute (Item.id item)))
        ]
        [ Html.span [ Attr.class "pattern-chip-name" ] [ Html.text (Item.name item) ]
        , Html.span [ Attr.class "pattern-chip-standing" ]
            [ Html.span [ Attr.attribute "aria-hidden" "true" ] [ Html.text (standingIcon itemStanding ++ " ") ]
            , Html.text (standingLabel itemStanding)
            ]
        ]


standingClass : Standing -> String
standingClass itemStanding =
    case itemStanding of
        ComingUp ->
            "standing-coming-up"

        BeingWorkedOn ->
            "standing-worked-on"

        PlayedWell ->
            "standing-read-well"


standingIcon : Standing -> String
standingIcon itemStanding =
    case itemStanding of
        ComingUp ->
            "○"

        BeingWorkedOn ->
            "◐"

        PlayedWell ->
            "●"


standingLabel : Standing -> String
standingLabel itemStanding =
    case itemStanding of
        ComingUp ->
            "coming up"

        BeingWorkedOn ->
            "working on"

        PlayedWell ->
            "played well"



-- LEVEL CHECK


levelCheck : Session -> Scales -> Html Msg
levelCheck session scales =
    Html.section [ Attr.class "settings-group" ]
        (Html.h2 [] [ Html.text "Level check" ]
            :: (if Standing.isCheckUnlocked session.zone (Requirements.forLevel scales.level) session.data.scaleAttempts then
                    [ Html.p [] [ Html.text "You play one example of each kind of scale and arpeggio of your level from memory, one after another. If you play them all well, you move up a level." ]
                    , Html.a [ Attr.class "button button-primary", Attr.href (Route.toPath (ScalesExerciseRoute LevelCheck)) ] [ Html.text "Take the level check" ]
                    ]

                else
                    [ Html.p [] [ Html.text "The level check unlocks when you play every scale and arpeggio of your level well." ] ]
               )
        )



-- NOT JUDGED


unjudged : Int -> Html Msg
unjudged atLevel =
    case Unjudged.forLevel atLevel of
        [] ->
            Html.text ""

        omitted ->
            Html.section [ Attr.class "settings-group" ]
                [ Html.h2 [] [ Html.text "Not judged" ]
                , Html.p [] [ Html.text ("These are part of ABRSM's " ++ gradeName atLevel ++ " scales and arpeggios, but the app does not judge them.") ]
                , Html.ul [] (List.map (\{ requirement, reason } -> Html.li [] [ Html.text (requirement ++ ": " ++ reason) ]) omitted)
                ]


{-| The name of the ABRSM grade that a level follows.
-}
gradeName : Int -> String
gradeName atLevel =
    if atLevel == 0 then
        "Initial Grade"

    else
        "Grade " ++ String.fromInt atLevel



-- CHANGING THE LEVEL


levelSelect : Int -> Html Msg
levelSelect current =
    Html.section [ Attr.class "settings-group" ]
        [ Html.label []
            [ Html.text "Level "
            , Html.select [ Events.onInput (String.toInt >> Maybe.withDefault current >> LevelChosen) ]
                (List.map
                    (\n -> Html.option [ Attr.value (String.fromInt n), Attr.selected (n == current) ] [ Html.text (Level.name n) ])
                    Level.all
                )
            ]
        , Html.p [] [ Html.text "Changing the level keeps how well you play every scale and arpeggio." ]
        ]
