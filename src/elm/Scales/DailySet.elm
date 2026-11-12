module Scales.DailySet exposing (forItems, forToday, remaining)

{-| Today's daily scales set: the items being worked on, then the next item to introduce when fewer than two are being worked on, then the least recently played items of the level, up to the daily goal.
The set is worked out from the attempts made before today began, so it stays the same all day and needs no storage.
-}

import Calendar exposing (dayKey)
import Scales exposing (Scales)
import Scales.Attempt as Attempt exposing (Attempt)
import Scales.Item as Item exposing (Item)
import Scales.Requirements as Requirements
import Scales.Standing as Standing exposing (Standing(..))
import Time


forToday : Time.Zone -> Time.Posix -> Scales -> List Attempt -> List Item
forToday zone now scales attempts =
    forItems zone now scales.dailyGoal (Requirements.forLevel scales.level) attempts


{-| The set for the given level items and daily goal.
-}
forItems : Time.Zone -> Time.Posix -> Int -> List Item -> List Attempt -> List Item
forItems zone now dailyGoal items allAttempts =
    let
        attempts =
            List.filter (\attempt -> dayKey zone attempt.startedAt < dayKey zone now) allAttempts

        beingWorkedOn =
            List.filter (\item -> Standing.standing zone (Item.id item) attempts == BeingWorkedOn) items

        introduced =
            Standing.nextToIntroduce zone items attempts |> Maybe.map List.singleton |> Maybe.withDefault []
    in
    (beingWorkedOn ++ introduced ++ leastRecentlyPlayed attempts items)
        |> uniqueItems
        |> List.take dailyGoal


{-| The items of today's set not yet played today, in order.
-}
remaining : Time.Zone -> Time.Posix -> Scales -> List Attempt -> List Item
remaining zone now scales attempts =
    List.drop (playedToday zone now attempts) (forToday zone now scales attempts)


playedToday : Time.Zone -> Time.Posix -> List Attempt -> Int
playedToday zone now attempts =
    List.length (List.filter (\attempt -> attempt.kind == Attempt.Daily && dayKey zone attempt.startedAt == dayKey zone now) attempts)


leastRecentlyPlayed : List Attempt -> List Item -> List Item
leastRecentlyPlayed attempts items =
    List.sortBy (lastPlayedMillis attempts) items


lastPlayedMillis : List Attempt -> Item -> Int
lastPlayedMillis attempts item =
    attempts
        |> List.filter (\attempt -> attempt.itemId == Item.id item)
        |> List.map (.startedAt >> Time.posixToMillis)
        |> List.maximum
        |> Maybe.withDefault 0


uniqueItems : List Item -> List Item
uniqueItems items =
    List.foldl
        (\item kept ->
            if List.member item kept then
                kept

            else
                kept ++ [ item ]
        )
        []
        items
