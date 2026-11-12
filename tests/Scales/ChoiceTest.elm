module Scales.ChoiceTest exposing (suite)

import Expect
import Scales.Attempt as Attempt exposing (Attempt)
import Scales.AttemptFixtures exposing (attempt, scaleC, scaleD, scaleE, scaleF)
import Scales.Choice as Choice exposing (Action(..), Offer)
import Scales.Item as Item exposing (Item)
import Scales.Requirements as Requirements
import Test exposing (Test, describe, test)
import Time


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


{-| Noon of day 10, which is today in these tests.
-}
now : Time.Posix
now =
    Time.millisToPosix (10 * dayMillis + dayMillis // 2)


{-| An attempt of the item and kind at noon of the given day.
-}
on : Int -> Attempt.Kind -> Item -> Float -> Attempt
on day kind item notes =
    attempt kind item (day * dayMillis + dayMillis // 2) notes


{-| A poor daily attempt of the item on the given day, which leaves it being worked on.
-}
workedOn : Item -> Int -> Attempt
workedOn item day =
    on day Attempt.Daily item 0.5


{-| Three good daily attempts of the item ending on the given day.
-}
playedWell : Item -> Int -> List Attempt
playedWell item day =
    List.map (\earlier -> on (day - earlier) Attempt.Daily item 0.95) [ 3, 2, 0 ]


offers : List Attempt -> List Offer
offers attempts =
    Choice.forItems Time.utc now [ scaleC, scaleD, scaleE, scaleF ] attempts


firstOffer : List Attempt -> Maybe Offer
firstOffer attempts =
    List.head (offers attempts)


suite : Test
suite =
    describe "Scales.Choice"
        [ describe "forItems"
            [ describe "when nothing has been played"
                [ test "offers only the first item to introduce" <|
                    \_ -> offers [] |> List.map .item |> Expect.equal [ scaleC ]
                , test "offers it to learn from the score" <|
                    \_ -> firstOffer [] |> Maybe.map .action |> Expect.equal (Just Learn)
                , test "marks it as new" <|
                    \_ -> firstOffer [] |> Maybe.map .isNew |> Expect.equal (Just True)
                ]
            , describe "when the item to introduce was played through from the score on an earlier day"
                [ test "offers it from memory" <|
                    \_ -> firstOffer [ on 9 Attempt.FromScore scaleC 0.3 ] |> Maybe.map .action |> Expect.equal (Just FromMemory)
                , test "still marks it as new" <|
                    \_ -> firstOffer [ on 9 Attempt.FromScore scaleC 0.3 ] |> Maybe.map .isNew |> Expect.equal (Just True)
                ]
            , describe "when the item to introduce was played through from the score today"
                [ test "offers it from memory" <|
                    \_ -> firstOffer [ on 10 Attempt.FromScore scaleC 0.3 ] |> Maybe.map .action |> Expect.equal (Just FromMemory)
                , test "still marks it as new" <|
                    \_ -> firstOffer [ on 10 Attempt.FromScore scaleC 0.3 ] |> Maybe.map .isNew |> Expect.equal (Just True)
                , test "marks it as practiced today" <|
                    \_ -> firstOffer [ on 10 Attempt.FromScore scaleC 0.3 ] |> Maybe.map .practicedToday |> Expect.equal (Just True)
                ]
            , describe "when one item is being worked on"
                [ test "offers it first, then the next item to introduce" <|
                    \_ -> offers [ workedOn scaleC 5 ] |> List.map .item |> Expect.equal [ scaleC, scaleD ]
                , test "offers it from memory" <|
                    \_ -> firstOffer [ workedOn scaleC 5 ] |> Maybe.map .action |> Expect.equal (Just FromMemory)
                , test "does not mark it as new" <|
                    \_ -> firstOffer [ workedOn scaleC 5 ] |> Maybe.map .isNew |> Expect.equal (Just False)
                , test "does not mark it as practiced today" <|
                    \_ -> firstOffer [ workedOn scaleC 5 ] |> Maybe.map .practicedToday |> Expect.equal (Just False)
                ]
            , describe "when two items are being worked on"
                [ test "offers the least recently played first and introduces nothing" <|
                    \_ -> offers [ workedOn scaleC 7, workedOn scaleD 5 ] |> List.map .item |> Expect.equal [ scaleD, scaleC ]
                ]
            , describe "when items are played well"
                [ test "offers them after the items being worked on, least recently played first" <|
                    \_ ->
                        offers (playedWell scaleC 8 ++ playedWell scaleD 6 ++ [ workedOn scaleE 9, workedOn scaleF 9 ])
                            |> List.map .item
                            |> Expect.equal [ scaleE, scaleF, scaleD ]
                , test "offers them from memory" <|
                    \_ -> firstOffer (playedWell scaleC 8 ++ playedWell scaleD 8 ++ playedWell scaleE 8 ++ playedWell scaleF 8) |> Maybe.map .action |> Expect.equal (Just FromMemory)
                ]
            , test "offers at most three items" <|
                \_ -> offers (List.concatMap (\item -> playedWell item 8) [ scaleC, scaleD, scaleE, scaleF ]) |> List.length |> Expect.equal 3
            , test "offers the same items in the same order whatever is played today" <|
                \_ ->
                    offers [ workedOn scaleC 5, workedOn scaleD 10, on 10 Attempt.Practice scaleC 1 ]
                        |> List.map (\offer -> ( offer.item, offer.isNew ))
                        |> Expect.equal (offers [ workedOn scaleC 5 ] |> List.map (\offer -> ( offer.item, offer.isNew )))
            ]
        , describe "forHome"
            [ test "offers a new user the first item of the level" <|
                \_ -> Choice.forHome Time.utc now 1 [] |> List.map .item |> Expect.equal (List.take 1 (Requirements.forLevel 1))
            ]
        , describe "runsFor"
            [ test "is three for an item coming up" <|
                \_ -> Choice.runsFor Time.utc (Item.id scaleC) [] |> Expect.equal 3
            , test "is three for an item being worked on" <|
                \_ -> Choice.runsFor Time.utc (Item.id scaleC) [ workedOn scaleC 5 ] |> Expect.equal 3
            , test "is one for an item played well" <|
                \_ -> Choice.runsFor Time.utc (Item.id scaleC) (playedWell scaleC 5) |> Expect.equal 1
            ]
        ]
