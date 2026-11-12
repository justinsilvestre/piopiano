module Page.HomeCalendar exposing (view)

{-| The practice calendar and streak in the side column of Home.
It is absent until the first day of practice.
-}

import Calendar exposing (Day)
import Html exposing (Html)
import Html.Attributes as Attr
import Page.HomeCalendarDay as CalendarDay exposing (Kind(..))
import Page.HomeCalendarMonths as Months
import Progress.PracticeDays as PracticeDays exposing (PracticeDays)
import Session exposing (Session)
import Ui.Format as Format


weekCount : Int
weekCount =
    20


view : Session -> Html msg
view session =
    let
        practiceDays =
            Session.practiceDays session
    in
    if PracticeDays.hasAny practiceDays then
        panel (Calendar.dayKey session.zone session.now) practiceDays

    else
        Html.text ""


panel : Day -> PracticeDays -> Html msg
panel today practiceDays =
    let
        streak =
            PracticeDays.streak today practiceDays
    in
    Html.section [ Attr.class "home-calendar" ]
        [ Html.div [ Attr.class "home-calendar-body" ]
            [ heading streak
            , grid today practiceDays
            , legend
            , footer streak
            ]
        ]


heading : { a | current : Int, best : Int } -> Html msg
heading streak =
    Html.div [ Attr.class "home-calendar-heading" ]
        [ Html.h2 [ Attr.class "home-calendar-streak" ] [ Html.text (currentText streak.current) ]
        , Html.span [ Attr.class "home-calendar-best" ] [ Html.text ("Best: " ++ Format.quantity streak.best "day" "days") ]
        ]


currentText : Int -> String
currentText current =
    if current == 0 then
        "No streak yet"

    else
        String.fromInt current ++ "-day streak"


footer : { a | current : Int, practicedToday : Bool } -> Html msg
footer streak =
    Html.div [ Attr.class "home-calendar-footer" ]
        [ Html.span [ Attr.class "home-calendar-span-wide" ] [ Html.text ("Last " ++ String.fromInt weekCount ++ " weeks") ]
        , Html.span [ Attr.class "home-calendar-span-narrow" ] [ Html.text "Recent weeks" ]
        , Html.span [] [ Html.text (keepGoingText streak) ]
        ]


keepGoingText : { a | current : Int, practicedToday : Bool } -> String
keepGoingText streak =
    if streak.practicedToday then
        "Practiced today"

    else
        "Practice today to make it " ++ String.fromInt (streak.current + 1)



-- GRID


grid : Day -> PracticeDays -> Html msg
grid today practiceDays =
    let
        weeks =
            Calendar.weeks weekCount today
    in
    Html.div
        [ Attr.class "home-calendar-grid"
        , Attr.attribute "role" "group"
        , Attr.attribute "aria-label" "Days practiced in recent weeks"
        ]
        (weekdayLabels :: List.map2 (week today practiceDays) (Months.labels weeks) weeks)


weekdayLabels : Html msg
weekdayLabels =
    Html.div [ Attr.class "home-calendar-weekdays", Attr.attribute "aria-hidden" "true" ]
        (Html.span [] []
            :: List.map (\label -> Html.span [] [ Html.text label ]) [ "M", "", "W", "", "F", "", "" ]
        )


week : Day -> PracticeDays -> Maybe String -> List Day -> Html msg
week today practiceDays monthLabel days =
    Html.div [ Attr.class "home-calendar-week" ]
        (Html.span [ Attr.class "home-calendar-month", Attr.attribute "aria-hidden" "true" ]
            [ Html.text (Maybe.withDefault "" monthLabel) ]
            :: List.map (square today practiceDays) days
        )


square : Day -> PracticeDays -> Day -> Html msg
square today practiceDays day =
    if Calendar.dayNumber day > Calendar.dayNumber today then
        Html.span [ Attr.class "home-calendar-day home-calendar-day-future", Attr.attribute "aria-hidden" "true" ] []

    else
        let
            kind =
                CalendarDay.kindOf day practiceDays

            text =
                CalendarDay.description day kind
        in
        Html.span
            [ Attr.class ("home-calendar-day " ++ kindClass kind ++ todayClass (day == today))
            , Attr.attribute "role" "img"
            , Attr.attribute "aria-label" text
            , Attr.title text
            ]
            []


kindClass : Kind -> String
kindClass kind =
    case kind of
        NoPractice ->
            "home-calendar-day-none"

        SightReadingOnly ->
            "home-calendar-day-sight-reading"

        PlayingOnly ->
            "home-calendar-day-playing"

        Both ->
            "home-calendar-day-both"


todayClass : Bool -> String
todayClass isToday =
    if isToday then
        " home-calendar-day-today"

    else
        ""


legend : Html msg
legend =
    Html.div [ Attr.class "home-calendar-legend" ]
        [ legendItem "home-calendar-swatch-sight-reading" "Sight-reading"
        , legendItem "home-calendar-swatch-playing" "Pieces and scales"
        ]


legendItem : String -> String -> Html msg
legendItem swatchClass label =
    Html.span [ Attr.class "home-calendar-legend-item" ]
        [ Html.span [ Attr.class ("home-calendar-swatch " ++ swatchClass), Attr.attribute "aria-hidden" "true" ] []
        , Html.text label
        ]
