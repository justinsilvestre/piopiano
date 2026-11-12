module Scales.Choice exposing (Action(..), Offer, forHome, forItems, runsFor)

{-| The scales and arpeggios offered for practice on a day, each with what to do with it.
Which items are offered, and in what order, is worked out from the attempts made before today began, so the list stays the same all day.
What to do with each item also takes today's attempts into account.
-}

import Calendar exposing (dayKey)
import Scales.Attempt exposing (Attempt)
import Scales.Item as Item exposing (Item)
import Scales.Played as Played
import Scales.Requirements as Requirements
import Scales.Standing as Standing exposing (Standing(..))
import Time


mostOffered : Int
mostOffered =
    3


{-| Whether to learn the item from its score or to play it from memory.
-}
type Action
    = Learn
    | FromMemory


{-| `isNew` marks the item being introduced, and `practicedToday` whether the item has any attempt today.
-}
type alias Offer =
    { item : Item
    , action : Action
    , isNew : Bool
    , practicedToday : Bool
    }


{-| The offers for the given scales level.
-}
forHome : Time.Zone -> Time.Posix -> Int -> List Attempt -> List Offer
forHome zone now level attempts =
    forItems zone now (Requirements.forLevel level) attempts


{-| The offers among the given items of a level: the items being worked on, least recently played first, then the next item to introduce, then the items played well, least recently played first.
At most three are offered.
-}
forItems : Time.Zone -> Time.Posix -> List Item -> List Attempt -> List Offer
forItems zone now items allAttempts =
    let
        isToday attempt =
            dayKey zone attempt.startedAt == dayKey zone now

        earlier =
            List.filter (not << isToday) allAttempts

        offerOf isNew item =
            { item = item
            , action = actionFor (Item.id item) allAttempts
            , isNew = isNew
            , practicedToday = List.any (\attempt -> isToday attempt && attempt.itemId == Item.id item) allAttempts
            }

        withStanding wanted =
            List.filter (\item -> Standing.standing zone (Item.id item) earlier == wanted) items
                |> List.sortBy (lastPlayedMillis earlier)
    in
    (List.map (offerOf False) (withStanding BeingWorkedOn)
        ++ List.map (offerOf True) (Maybe.withDefault [] (Maybe.map List.singleton (Standing.nextToIntroduce zone items earlier)))
        ++ List.map (offerOf False) (withStanding PlayedWell)
    )
        |> List.take mostOffered


{-| The number of runs in a practice sitting of the item: one for an item played well, and three otherwise.
-}
runsFor : Time.Zone -> String -> List Attempt -> Int
runsFor zone itemId attempts =
    if Standing.standing zone itemId attempts == PlayedWell then
        1

    else
        3


actionFor : String -> List Attempt -> Action
actionFor itemId attempts =
    if Played.isPlayedFromScore itemId attempts then
        FromMemory

    else
        Learn


lastPlayedMillis : List Attempt -> Item -> Int
lastPlayedMillis attempts item =
    attempts
        |> List.filter (\attempt -> attempt.itemId == Item.id item)
        |> List.map (.startedAt >> Time.posixToMillis)
        |> List.maximum
        |> Maybe.withDefault 0
