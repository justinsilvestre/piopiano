module Calendar exposing (Day, dayKey, dayNumber, fromDayNumber, previousDay, weeks)

{-| Local calendar days, for anything that counts what happened on a day.
-}

import Time


{-| A year, a month from 1 to 12, and a day of the month.
-}
type alias Day =
    ( Int, Int, Int )


{-| The local year, month, and day of a moment. Two moments have the same key exactly when they fall on the same local day.
-}
dayKey : Time.Zone -> Time.Posix -> Day
dayKey zone time =
    ( Time.toYear zone time, monthNumber (Time.toMonth zone time), Time.toDay zone time )


{-| A moment on the local day before the given moment's day.
It steps back twelve hours at a time until the local day changes, so that days made longer or shorter by daylight saving time are neither skipped nor repeated.
-}
previousDay : Time.Zone -> Time.Posix -> Time.Posix
previousDay zone time =
    let
        earlier =
            Time.millisToPosix (Time.posixToMillis time - halfDayMillis)
    in
    if dayKey zone earlier == dayKey zone time then
        previousDay zone earlier

    else
        earlier


{-| Numbers days so that consecutive days have consecutive numbers. 1 January 1970 is day 0.
-}
dayNumber : Day -> Int
dayNumber ( year, month, day ) =
    let
        -- Counting years from March puts the leap day at the end of the year.
        marchYear =
            if month <= 2 then
                year - 1

            else
                year

        era =
            floorDiv marchYear 400

        yearOfEra =
            marchYear - era * 400

        dayOfYear =
            (153 * modBy 12 (month + 9) + 2) // 5 + day - 1

        dayOfEra =
            yearOfEra * 365 + yearOfEra // 4 - yearOfEra // 100 + dayOfYear
    in
    era * daysPerEra + dayOfEra - daysFromYearZeroTo1970


fromDayNumber : Int -> Day
fromDayNumber number =
    let
        shifted =
            number + daysFromYearZeroTo1970

        era =
            floorDiv shifted daysPerEra

        dayOfEra =
            shifted - era * daysPerEra

        yearOfEra =
            (dayOfEra - dayOfEra // 1460 + dayOfEra // 36524 - dayOfEra // 146096) // 365

        dayOfYear =
            dayOfEra - (365 * yearOfEra + yearOfEra // 4 - yearOfEra // 100)

        marchMonth =
            (5 * dayOfYear + 2) // 153

        month =
            modBy 12 (marchMonth + 2) + 1

        marchYear =
            yearOfEra + era * 400
    in
    ( if month <= 2 then
        marchYear + 1

      else
        marchYear
    , month
    , dayOfYear - (153 * marchMonth + 2) // 5 + 1
    )


{-| The last whole weeks up to the one containing today, each from Monday to Sunday, the earliest first.
The current week runs past today to its Sunday.
-}
weeks : Int -> Day -> List (List Day)
weeks count today =
    let
        todayNumber =
            dayNumber today

        -- Day 0 was a Thursday, so a Monday's number plus 3 is a multiple of 7.
        firstMonday =
            todayNumber - modBy 7 (todayNumber + 3) - 7 * (count - 1)
    in
    List.range 0 (count - 1)
        |> List.map (\week -> List.range 0 6 |> List.map (\weekday -> fromDayNumber (firstMonday + 7 * week + weekday)))


floorDiv : Int -> Int -> Int
floorDiv numerator denominator =
    floor (toFloat numerator / toFloat denominator)


daysPerEra : Int
daysPerEra =
    146097


daysFromYearZeroTo1970 : Int
daysFromYearZeroTo1970 =
    719468


halfDayMillis : Int
halfDayMillis =
    12 * 60 * 60 * 1000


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
