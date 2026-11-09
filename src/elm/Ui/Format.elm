module Ui.Format exposing (date, duration, percent, percentOrDash, quantity)

{-| Short human-readable forms of numbers and times.
-}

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


date : Time.Zone -> Time.Posix -> String
date zone time =
    String.fromInt (Time.toYear zone time)
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (monthNumber (Time.toMonth zone time)))
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (Time.toDay zone time))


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
