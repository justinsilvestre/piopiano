module CalendarTest exposing (suite)

import Calendar
import Expect
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Calendar"
        [ describe "dayNumber"
            [ test "numbers 1 January 1970 as 0" <|
                \_ ->
                    Calendar.dayNumber ( 1970, 1, 1 )
                        |> Expect.equal 0
            , test "follows the last day of February in a leap year with the first of March" <|
                \_ ->
                    Calendar.dayNumber ( 2024, 3, 1 )
                        - Calendar.dayNumber ( 2024, 2, 29 )
                        |> Expect.equal 1
            , test "follows the last day of a year with the first of the next" <|
                \_ ->
                    Calendar.dayNumber ( 2027, 1, 1 )
                        - Calendar.dayNumber ( 2026, 12, 31 )
                        |> Expect.equal 1
            , test "counts 366 days in a leap year" <|
                \_ ->
                    Calendar.dayNumber ( 2001, 1, 1 )
                        - Calendar.dayNumber ( 2000, 1, 1 )
                        |> Expect.equal 366
            ]
        , describe "fromDayNumber"
            [ test "undoes dayNumber" <|
                \_ ->
                    [ ( 1969, 12, 31 ), ( 2000, 2, 29 ), ( 2026, 11, 12 ), ( 2100, 3, 1 ) ]
                        |> List.map (Calendar.dayNumber >> Calendar.fromDayNumber)
                        |> Expect.equal [ ( 1969, 12, 31 ), ( 2000, 2, 29 ), ( 2026, 11, 12 ), ( 2100, 3, 1 ) ]
            ]
        , describe "weeks"
            [ test "gives the requested number of weeks" <|
                \_ ->
                    Calendar.weeks 3 ( 2026, 11, 12 )
                        |> List.length
                        |> Expect.equal 3
            , test "starts the current week on its Monday" <|
                \_ ->
                    Calendar.weeks 2 ( 2026, 11, 12 )
                        |> List.reverse
                        |> List.head
                        |> Maybe.andThen List.head
                        |> Expect.equal (Just ( 2026, 11, 9 ))
            , test "ends the current week on its Sunday, after today" <|
                \_ ->
                    Calendar.weeks 2 ( 2026, 11, 12 )
                        |> List.reverse
                        |> List.head
                        |> Maybe.andThen (List.reverse >> List.head)
                        |> Expect.equal (Just ( 2026, 11, 15 ))
            , test "puts the earliest week first" <|
                \_ ->
                    Calendar.weeks 2 ( 2026, 11, 12 )
                        |> List.head
                        |> Maybe.andThen List.head
                        |> Expect.equal (Just ( 2026, 11, 2 ))
            , test "starts on today when today is a Monday" <|
                \_ ->
                    Calendar.weeks 1 ( 2026, 11, 9 )
                        |> List.head
                        |> Maybe.andThen List.head
                        |> Expect.equal (Just ( 2026, 11, 9 ))
            , test "keeps seven days in every week" <|
                \_ ->
                    Calendar.weeks 4 ( 2026, 11, 15 )
                        |> List.map List.length
                        |> Expect.equal [ 7, 7, 7, 7 ]
            ]
        ]
