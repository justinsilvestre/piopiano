module Scales.DailySetTest exposing (suite)

import Expect
import Scales exposing (Scales)
import Scales.Attempt as Attempt exposing (Attempt)
import Scales.AttemptFixtures exposing (attempt, scaleC, scaleD, scaleE, scaleF)
import Scales.DailySet as DailySet
import Scales.Item exposing (Item)
import Scales.Requirements as Requirements
import Test exposing (Test, describe, test)
import Time


dayMillis : Int
dayMillis =
    86400000


{-| Noon on the tenth day after the epoch, in UTC.
-}
now : Time.Posix
now =
    Time.millisToPosix (10 * dayMillis + dayMillis // 2)


{-| A daily attempt of the item at noon of the given day.
-}
played : Item -> Int -> Float -> Attempt
played item day notes =
    attempt Attempt.Daily item (day * dayMillis + dayMillis // 2) notes


{-| Three good attempts of the item ending at noon of the given day.
-}
playedWell : Item -> Int -> List Attempt
playedWell item day =
    [ played item (day - 3) 0.95, played item (day - 2) 0.95, played item day 0.95 ]


setOf : Int -> List Item -> List Attempt -> List Item
setOf goal items attempts =
    DailySet.forItems Time.utc now goal items attempts


suite : Test
suite =
    describe "Scales.DailySet"
        [ describe "forItems"
            [ test "starts with the first item to introduce when nothing has been played" <|
                \_ -> setOf 3 [ scaleC, scaleD, scaleE, scaleF ] [] |> Expect.equal [ scaleC, scaleD, scaleE ]
            , test "puts the item being worked on first, then the next to introduce" <|
                \_ -> setOf 2 [ scaleC, scaleD, scaleE ] [ played scaleC 5 0.5 ] |> Expect.equal [ scaleC, scaleD ]
            , test "puts an item being worked on before an earlier item played well" <|
                \_ ->
                    setOf 2 [ scaleC, scaleD, scaleE ] (playedWell scaleC 5 ++ [ played scaleD 5 0.5 ])
                        |> Expect.equal [ scaleD, scaleE ]
            , test "introduces nothing when two items are being worked on" <|
                \_ ->
                    setOf 3 [ scaleC, scaleD, scaleE, scaleF ] (playedWell scaleE 4 ++ [ played scaleC 5 0.5, played scaleD 5 0.5 ])
                        |> Expect.equal [ scaleC, scaleD, scaleF ]
            , test "fills the rest with the least recently played items" <|
                \_ ->
                    setOf 2 [ scaleC, scaleD, scaleE ] (playedWell scaleC 9 ++ playedWell scaleD 7 ++ playedWell scaleE 8)
                        |> Expect.equal [ scaleD, scaleE ]
            , test "is limited to the daily goal" <|
                \_ -> setOf 1 [ scaleC, scaleD ] [] |> Expect.equal [ scaleC ]
            , test "holds each item once" <|
                \_ -> setOf 3 [ scaleC, scaleD ] [] |> Expect.equal [ scaleC, scaleD ]
            , test "starts at Level 8 with its first three items" <|
                \_ -> setOf 3 levelEight [] |> Expect.equal (List.take 3 levelEight)
            , test "introduces the next item of Level 8 once one of the first is played well" <|
                \_ ->
                    setOf 3 levelEight (List.concatMap (\item -> playedWell item 9) (List.take 1 levelEight) ++ List.map (\item -> played item 9 0.5) (List.take 1 (List.drop 1 levelEight)))
                        |> Expect.equal (List.take 3 (List.drop 1 levelEight))
            , test "is not changed by attempts made today" <|
                \_ ->
                    setOf 3 [ scaleC, scaleD, scaleE, scaleF ] [ played scaleC 5 0.5, played scaleF 10 0.5, played scaleC 10 0.95 ]
                        |> Expect.equal (setOf 3 [ scaleC, scaleD, scaleE, scaleF ] [ played scaleC 5 0.5 ])
            ]
        , describe "remaining"
            [ test "is the whole set before anything is played today" <|
                \_ -> remainingWith [ played scaleC 5 0.5 ] |> Expect.equal (DailySet.forToday Time.utc now scales [ played scaleC 5 0.5 ])
            , test "leaves out one exercise for each daily attempt made today" <|
                \_ -> List.length (remainingWith [ played scaleC 10 0.5 ]) |> Expect.equal (List.length (remainingWith []) - 1)
            , test "does not count attempts played again today" <|
                \_ -> remainingWith [ attempt Attempt.Again scaleC (10 * dayMillis + 1000) 0.5 ] |> Expect.equal (remainingWith [])
            , test "does not count attempts made on earlier days" <|
                \_ -> remainingWith [ played scaleC 9 0.5 ] |> Expect.equal (DailySet.forToday Time.utc now scales [ played scaleC 9 0.5 ])
            ]
        ]


levelEight : List Item
levelEight =
    Requirements.forLevel 8


scales : Scales
scales =
    { level = 1, levelSetAt = Time.millisToPosix 0, dailyGoal = 3 }


remainingWith : List Attempt -> List Item
remainingWith attempts =
    DailySet.remaining Time.utc now scales attempts
