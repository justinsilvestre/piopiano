module Calendar exposing (dayKey, previousDay)

{-| Local calendar days, for anything that counts what happened on a day.
-}

import Time


{-| The local year, month, and day of a moment. Two moments have the same key exactly when they fall on the same local day.
-}
dayKey : Time.Zone -> Time.Posix -> ( Int, Int, Int )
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
