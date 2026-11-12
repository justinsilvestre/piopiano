module Page.HomeCalendarMonthsTest exposing (suite)

import Calendar
import Expect
import Page.HomeCalendarMonths as Months
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.HomeCalendarMonths"
        [ describe "labels"
            [ test "names the month that starts in a week" <|
                \_ ->
                    Months.labels (Calendar.weeks 3 ( 2026, 11, 12 ))
                        |> List.map (Maybe.withDefault "")
                        |> Expect.equal [ "Nov", "", "" ]
            , test "leaves weeks without a month start unlabeled" <|
                \_ ->
                    Months.labels (Calendar.weeks 2 ( 2026, 11, 20 ))
                        |> Expect.equal [ Nothing, Nothing ]
            , test "labels a week where the first falls on a Sunday" <|
                \_ ->
                    Months.labels (Calendar.weeks 1 ( 2026, 10, 28 ))
                        |> Expect.equal [ Just "Nov" ]
            ]
        ]
