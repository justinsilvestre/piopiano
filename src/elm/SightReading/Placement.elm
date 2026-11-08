module SightReading.Placement exposing (Next(..), afterExercise, firstLevel, whenNoneFits)

{-| The rules of the placement: one exercise per level from Level 1 upwards,
until one goes poorly, and the user starts at the last level that went well.
-}

import SightReading.Level as Level


{-| The share of an exercise's notes that must be right for the level to count as having gone well.
-}
passMark : Float
passMark =
    0.7


firstLevel : Int
firstLevel =
    1


type Next
    = ReadLevel Int
    | PlacedAt Int


{-| What follows an exercise read at the given level, given the share of its notes that were right.
-}
afterExercise : Int -> Float -> Next
afterExercise level notes =
    if notes < passMark then
        PlacedAt (max firstLevel (level - 1))

    else if level >= Level.count then
        PlacedAt Level.count

    else
        ReadLevel (level + 1)


{-| The level to place the user at when no exercise fits the given level.
-}
whenNoneFits : Int -> Int
whenNoneFits level =
    max firstLevel (level - 1)
