module Ui.Format exposing (calendarDay, date, duration, monthName, percent, percentOrDash, practiceTime, quantity, shortDay)

{-| Short human-readable forms of numbers and times.
-}

import Calendar
import Time


percent : Float -> String
percent value =
    String.fromInt (round (value * 100)) ++ "%"


{-| A share as a percentage, or an en dash when there is nothing to score yet.
-}
percentOrDash : Maybe Float -> String
percentOrDash value =
    Maybe.map percent value |> Maybe.withDefault "–"


{-| A count followed by the singular or plural form of a noun, for example "1 piece" or "3 pieces".
-}
quantity : Int -> String -> String -> String
quantity count singular plural =
    String.fromInt count
        ++ " "
        ++ (if count == 1 then
                singular

            else
                plural
           )


{-| A duration in milliseconds as minutes and seconds, for example "3m 05s".
-}
duration : Int -> String
duration ms =
    let
        totalSeconds =
            ms // 1000

        seconds =
            modBy 60 totalSeconds
    in
    String.fromInt (totalSeconds // 60) ++ "m " ++ String.padLeft 2 '0' (String.fromInt seconds) ++ "s"


{-| Time spent practicing, in milliseconds, rounded down to the minute: "< 1 min", "50 min", or "1 h 40".
-}
practiceTime : Int -> String
practiceTime ms =
    let
        minutes =
            ms // 60000
    in
    if minutes < 1 then
        "< 1 min"

    else if minutes < 60 then
        String.fromInt minutes ++ " min"

    else
        String.fromInt (minutes // 60) ++ " h " ++ String.padLeft 2 '0' (String.fromInt (modBy 60 minutes))


date : Time.Zone -> Time.Posix -> String
date zone time =
    String.fromInt (Time.toYear zone time)
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (monthNumber (Time.toMonth zone time)))
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (Time.toDay zone time))


{-| The day of a moment as seen from now: "Today", "Yesterday", or a date such as "Nov 3", with the year when it is another year.
-}
shortDay : Time.Zone -> Time.Posix -> Time.Posix -> String
shortDay zone now time =
    let
        (( year, _, day ) as moment) =
            Calendar.dayKey zone time

        daysAgo =
            Calendar.dayNumber (Calendar.dayKey zone now) - Calendar.dayNumber moment
    in
    if daysAgo == 0 then
        "Today"

    else if daysAgo == 1 then
        "Yesterday"

    else
        monthAbbreviation (Time.toMonth zone time)
            ++ " "
            ++ String.fromInt day
            ++ (if year == Time.toYear zone now then
                    ""

                else
                    ", " ++ String.fromInt year
               )


{-| A local day with its weekday, for example "Mon, Nov 9, 2026".
-}
calendarDay : Calendar.Day -> String
calendarDay (( year, month, day ) as moment) =
    weekdayName moment ++ ", " ++ monthName month ++ " " ++ String.fromInt day ++ ", " ++ String.fromInt year


{-| The abbreviated name of a month given by its number from 1 to 12.
-}
monthName : Int -> String
monthName month =
    [ Time.Jan, Time.Feb, Time.Mar, Time.Apr, Time.May, Time.Jun, Time.Jul, Time.Aug, Time.Sep, Time.Oct, Time.Nov, Time.Dec ]
        |> List.drop (month - 1)
        |> List.head
        |> Maybe.map monthAbbreviation
        |> Maybe.withDefault ""


weekdayName : Calendar.Day -> String
weekdayName day =
    -- Day 0 of the day numbering was a Thursday.
    [ "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun" ]
        |> List.drop (modBy 7 (Calendar.dayNumber day + 3))
        |> List.head
        |> Maybe.withDefault ""


monthAbbreviation : Time.Month -> String
monthAbbreviation month =
    case month of
        Time.Jan ->
            "Jan"

        Time.Feb ->
            "Feb"

        Time.Mar ->
            "Mar"

        Time.Apr ->
            "Apr"

        Time.May ->
            "May"

        Time.Jun ->
            "Jun"

        Time.Jul ->
            "Jul"

        Time.Aug ->
            "Aug"

        Time.Sep ->
            "Sep"

        Time.Oct ->
            "Oct"

        Time.Nov ->
            "Nov"

        Time.Dec ->
            "Dec"


monthNumber : Time.Month -> Int
monthNumber month =
    case month of
        Time.Jan ->
            1

        Time.Feb ->
            2

        Time.Mar ->
            3

        Time.Apr ->
            4

        Time.May ->
            5

        Time.Jun ->
            6

        Time.Jul ->
            7

        Time.Aug ->
            8

        Time.Sep ->
            9

        Time.Oct ->
            10

        Time.Nov ->
            11

        Time.Dec ->
            12
