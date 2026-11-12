module Page.SightReadingHistory exposing (calendar, recent)

{-| The history on the sight-reading home: a calendar of the daily sets of recent weeks, and the recent exercises.
-}

import Calendar
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import List.Extra
import Page.SightReading exposing (Model, Msg(..))
import Page.SightReadingSummary as Summary exposing (DayMark(..))
import Session exposing (Session)
import SightReading exposing (SightReading)
import SightReading.ExerciseAttempt as ExerciseAttempt
import SightReading.Request exposing (Request(..))
import Ui.Format as Format
import Ui.ShowMore as ShowMore



-- CALENDAR


{-| The weeks run down the card, each from Monday to Sunday, with every day marked by how far its set got.
-}
calendar : Session -> SightReading -> Html msg
calendar session sightReading =
    let
        today =
            Calendar.dayKey session.zone session.now

        weeks =
            Summary.calendar session.zone session.now session.data.exerciseAttempts
                |> List.map (List.map (\day -> ( day, Summary.dayMark today sightReading.dailyGoal day )))

        completed =
            List.concat weeks |> List.filter (Tuple.second >> (==) SetCompleted) |> List.length
    in
    Html.section [ Attr.class "training-card" ]
        [ Html.div [ Attr.class "training-card-head training-card-head-row" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Daily sets" ]
            , Html.span [ Attr.class "training-card-aside" ] [ Html.text (Format.quantity completed "set" "sets" ++ " in the last " ++ String.fromInt (List.length weeks) ++ " weeks") ]
            ]
        , Html.div [ Attr.class "set-calendar", Attr.attribute "role" "group", Attr.attribute "aria-label" "Daily sets in recent weeks" ]
            (weekdays :: List.indexedMap (week today sightReading.dailyGoal) weeks)
        , Html.div [ Attr.class "set-calendar-legend" ]
            [ legendItem "set-day-completed" "Completed"
            , legendItem "set-day-started" "Partly done"
            ]
        ]


weekdays : Html msg
weekdays =
    Html.div [ Attr.class "set-calendar-row set-calendar-weekdays", Attr.attribute "aria-hidden" "true" ]
        (Html.span [] [] :: List.map (\label -> Html.span [] [ Html.text label ]) [ "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" ])


week : Calendar.Day -> Int -> Int -> List ( Summary.Day, DayMark ) -> Html msg
week today dailyGoal index days =
    Html.div [ Attr.class "set-calendar-row" ]
        (Html.span [ Attr.class "set-calendar-month", Attr.attribute "aria-hidden" "true" ] [ Html.text (monthLabel index (List.map (Tuple.first >> .day) days)) ]
            :: List.map (dayCell today dailyGoal) days
        )


{-| The month that starts in the week, and for the first week otherwise the month it begins in.
-}
monthLabel : Int -> List Calendar.Day -> String
monthLabel index days =
    case ( List.filter (\( _, _, day ) -> day == 1) days, index, days ) of
        ( ( _, month, _ ) :: _, _, _ ) ->
            Format.monthName month

        ( [], 0, ( _, month, _ ) :: _ ) ->
            Format.monthName month

        _ ->
            ""


dayCell : Calendar.Day -> Int -> ( Summary.Day, DayMark ) -> Html msg
dayCell today dailyGoal ( { day, done }, mark ) =
    let
        ( _, _, dayOfMonth ) =
            day

        number =
            Html.text (String.fromInt dayOfMonth)
    in
    if mark == Upcoming then
        Html.span [ Attr.class "set-day set-day-upcoming", Attr.attribute "aria-hidden" "true" ] [ number ]

    else
        let
            description =
                Format.calendarDay day ++ ": " ++ markText dailyGoal done mark
        in
        Html.span
            [ Attr.classList [ ( "set-day", True ), ( markClass mark, True ), ( "set-day-today", day == today ) ]
            , Attr.attribute "role" "img"
            , Attr.attribute "aria-label" description
            , Attr.title description
            ]
            [ number ]


markClass : DayMark -> String
markClass mark =
    case mark of
        SetCompleted ->
            "set-day-completed"

        SetStarted ->
            "set-day-started"

        _ ->
            "set-day-none"


markText : Int -> Int -> DayMark -> String
markText dailyGoal done mark =
    case mark of
        SetCompleted ->
            "set completed, " ++ Format.quantity done "exercise" "exercises"

        SetStarted ->
            String.fromInt done ++ " of " ++ Format.quantity dailyGoal "exercise" "exercises"

        _ ->
            "no exercises"


legendItem : String -> String -> Html msg
legendItem markClassName label =
    Html.span [ Attr.class "set-calendar-legend-item" ]
        [ Html.span [ Attr.class ("set-day set-day-swatch " ++ markClassName), Attr.attribute "aria-hidden" "true" ] []
        , Html.text label
        ]



-- RECENT EXERCISES


{-| The recent exercises under the day they were read on, most recent first, a few at a time.
-}
recent : Session -> Model -> Html Msg
recent session model =
    let
        entries =
            Summary.recentEntries session.data.exercises session.data.exerciseAttempts

        dayOf entry =
            Calendar.dayKey session.zone entry.attempt.startedAt
    in
    Html.section [ Attr.class "training-card" ]
        (Html.h2 [ Attr.class "training-card-title" ] [ Html.text "Recent exercises" ]
            :: (if List.isEmpty entries then
                    [ Html.p [ Attr.class "history-empty" ] [ Html.text "No exercises yet." ] ]

                else
                    List.take model.entriesShown entries
                        |> List.Extra.groupWhile (\one other -> dayOf one == dayOf other)
                        |> List.concatMap (dayGroup session)
               )
            ++ [ ShowMore.view MoreEntriesPressed "exercises" { shown = min model.entriesShown (List.length entries), total = List.length entries } ]
        )


dayGroup : Session -> ( Summary.Entry, List Summary.Entry ) -> List (Html Msg)
dayGroup session ( first, others ) =
    [ Html.h3 [ Attr.class "training-group-title" ] [ Html.text (Format.shortDay session.zone session.now first.attempt.startedAt) ]
    , Html.ul [ Attr.class "exercise-history" ] (List.map (entryRow session) (first :: others))
    ]


entryRow : Session -> Summary.Entry -> Html Msg
entryRow session { exercise, attempt } =
    let
        { title, composer, measures } =
            Summary.sourceParts (Session.pieces session) exercise

        notes =
            kindNote attempt.kind ++ List.map (Summary.adaptationText exercise.patternIds) exercise.adaptations
    in
    Html.li []
        [ Html.button [ Attr.type_ "button", Attr.class "exercise-entry", Events.onClick (BeginPressed (ViewAttempt attempt.id)) ]
            [ Html.span [ Attr.class "exercise-entry-title" ] [ Html.text title ]
            , Html.span [ Attr.class "exercise-entry-detail" ]
                [ Html.text (String.join " · " (List.filter (not << String.isEmpty) [ composer, measures ] ++ notes)) ]
            , Html.span [ Attr.class "exercise-entry-scores" ]
                [ entryScore "Notes" (Format.percent attempt.notes)
                , entryScore "Timing" (Format.percentOrDash attempt.timing)
                , entryScore "Flow" (Format.percent attempt.flow)
                ]
            ]
        ]


entryScore : String -> String -> Html msg
entryScore label value =
    Html.span [ Attr.class "exercise-entry-score" ]
        [ Html.span [ Attr.class "exercise-entry-score-label" ] [ Html.text (label ++ " ") ]
        , Html.text value
        ]


kindNote : ExerciseAttempt.Kind -> List String
kindNote kind =
    case kind of
        ExerciseAttempt.Repeat ->
            [ "repeat" ]

        ExerciseAttempt.Stretch ->
            [ "stretch" ]

        ExerciseAttempt.LevelCheck ->
            [ "level check" ]

        ExerciseAttempt.Placement ->
            [ "placement" ]

        _ ->
            []
