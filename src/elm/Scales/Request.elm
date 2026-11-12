module Scales.Request exposing (Request(..))

{-| What the scales exercise screen was opened for: the level check, one item played from memory, or a practice sitting of one item, which plays it from memory several times in a row.
Items are named by their ids.
-}


type Request
    = LevelCheck
    | PlayItem String
    | Practice String
