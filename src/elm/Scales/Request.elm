module Scales.Request exposing (Request(..))

{-| What the scales exercise screen was opened for: today's set, the level check, or one item played from memory, named by its id.
-}


type Request
    = DailySet
    | LevelCheck
    | PlayItem String
