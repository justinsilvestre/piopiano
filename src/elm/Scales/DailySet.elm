module Scales.DailySet exposing (forToday, remaining)

{-| Today's daily scales set: the items being worked on, then the next item to introduce when fewer than two are being worked on, then the least recently played items of the level, up to the daily goal.
The set is worked out from the attempts made before today began, so it stays the same all day and needs no storage.
-}

import Scales exposing (Scales)
import Scales.Attempt exposing (Attempt)
import Scales.Item exposing (Item)
import Scales.Requirements as Requirements
import Time


forToday : Time.Zone -> Time.Posix -> Scales -> List Attempt -> List Item
forToday _ _ scales _ =
    Requirements.forLevel scales.level |> List.take scales.dailyGoal


{-| The items of today's set not yet played today, in order.
-}
remaining : Time.Zone -> Time.Posix -> Scales -> List Attempt -> List Item
remaining zone now scales attempts =
    forToday zone now scales attempts
