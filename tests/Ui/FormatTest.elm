module Ui.FormatTest exposing (suite)

import Calendar
import Expect
import Test exposing (Test, describe, test)
import Time
import Ui.Format as Format


suite : Test
suite =
    describe "Ui.Format"
        [ describe "percentOrDash"
            [ test "rounds a share to a whole percentage" <|
                \_ -> Format.percentOrDash (Just 0.756) |> Expect.equal "76%"
            , test "gives an en dash when there is no share" <|
                \_ -> Format.percentOrDash Nothing |> Expect.equal "–"
            ]
        , describe "quantity"
            [ test "uses the singular for one" <|
                \_ -> Format.quantity 1 "piece" "pieces" |> Expect.equal "1 piece"
            , test "uses the plural for several" <|
                \_ -> Format.quantity 3 "piece" "pieces" |> Expect.equal "3 pieces"
            , test "uses the plural for none" <|
                \_ -> Format.quantity 0 "piece" "pieces" |> Expect.equal "0 pieces"
            ]
        , describe "shortDay"
            [ test "says Today for a moment earlier the same day" <|
                \_ -> Format.shortDay Time.utc (at 2026 11 12 18) (at 2026 11 12 8) |> Expect.equal "Today"
            , test "says Yesterday for a moment the day before" <|
                \_ -> Format.shortDay Time.utc (at 2026 11 12 1) (at 2026 11 11 23) |> Expect.equal "Yesterday"
            , test "gives the month and day for an earlier day this year" <|
                \_ -> Format.shortDay Time.utc (at 2026 11 12 8) (at 2026 11 3 8) |> Expect.equal "Nov 3"
            , test "adds the year for a day in another year" <|
                \_ -> Format.shortDay Time.utc (at 2026 1 2 8) (at 2025 12 30 8) |> Expect.equal "Dec 30, 2025"
            ]
        , describe "calendarDay"
            [ test "gives the weekday, month, day, and year" <|
                \_ -> Format.calendarDay ( 2026, 11, 9 ) |> Expect.equal "Mon, Nov 9, 2026"
            , test "names a Sunday correctly" <|
                \_ -> Format.calendarDay ( 2026, 11, 15 ) |> Expect.equal "Sun, Nov 15, 2026"
            ]
        , describe "practiceTime"
            [ test "says under a minute for a few seconds" <|
                \_ -> Format.practiceTime 40000 |> Expect.equal "< 1 min"
            , test "gives whole minutes under an hour" <|
                \_ -> Format.practiceTime (50 * 60000 + 30000) |> Expect.equal "50 min"
            , test "gives hours and padded minutes from an hour on" <|
                \_ -> Format.practiceTime (100 * 60000) |> Expect.equal "1 h 40"
            , test "pads minutes under ten" <|
                \_ -> Format.practiceTime (125 * 60000) |> Expect.equal "2 h 05"
            ]
        , describe "monthName"
            [ test "abbreviates December" <|
                \_ -> Format.monthName 12 |> Expect.equal "Dec"
            ]
        ]


{-| A moment in UTC, from the year, month, day, and hour.
-}
at : Int -> Int -> Int -> Int -> Time.Posix
at year month day hour =
    Time.millisToPosix ((Calendar.dayNumber ( year, month, day ) * 24 + hour) * 3600000)
