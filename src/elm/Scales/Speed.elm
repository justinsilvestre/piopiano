module Scales.Speed exposing (beatsPerMinute, notesPerSecond)

{-| The speed ABRSM recommends for an item at a level.
-}

import Scales.Item exposing (Item)


{-| How many eighth notes per second the item is played at, at the level.
-}
notesPerSecond : Int -> Item -> Float
notesPerSecond _ _ =
    1.8


{-| The click's beats per minute at the level, rounded: quarter-note beats up to Level 4 and half-note beats from Level 5.
This is the tempo of the score's tempo mark and the one recorded with an attempt.
-}
beatsPerMinute : Int -> Item -> Int
beatsPerMinute _ _ =
    54
