module Page.HomeCalendarDayTest exposing (suite)

import Expect
import Page.HomeCalendarDay as CalendarDay exposing (Kind(..))
import Set
import Test exposing (Test, describe, test)


day : ( Int, Int, Int )
day =
    ( 2026, 11, 9 )


suite : Test
suite =
    describe "Page.HomeCalendarDay"
        [ describe "kindOf"
            [ test "is no practice on a day with none" <|
                \_ -> CalendarDay.kindOf day { sightReading = Set.empty, playing = Set.empty } |> Expect.equal NoPractice
            , test "is sight-reading only when only sight-reading counted" <|
                \_ -> CalendarDay.kindOf day { sightReading = Set.singleton day, playing = Set.empty } |> Expect.equal SightReadingOnly
            , test "is playing only when only pieces or scales were played" <|
                \_ -> CalendarDay.kindOf day { sightReading = Set.empty, playing = Set.singleton day } |> Expect.equal PlayingOnly
            , test "is both when both kinds counted" <|
                \_ -> CalendarDay.kindOf day { sightReading = Set.singleton day, playing = Set.singleton day } |> Expect.equal Both
            ]
        , describe "description"
            [ test "gives the date and no practice" <|
                \_ -> CalendarDay.description day NoPractice |> Expect.equal "Mon, Nov 9, 2026: no practice"
            , test "names sight-reading" <|
                \_ -> CalendarDay.description day SightReadingOnly |> Expect.equal "Mon, Nov 9, 2026: sight-reading"
            , test "names pieces or scales" <|
                \_ -> CalendarDay.description day PlayingOnly |> Expect.equal "Mon, Nov 9, 2026: pieces or scales"
            , test "names both kinds" <|
                \_ -> CalendarDay.description day Both |> Expect.equal "Mon, Nov 9, 2026: sight-reading, and pieces or scales"
            ]
        ]
