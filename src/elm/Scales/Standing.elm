module Scales.Standing exposing (Standing(..), checkVerdict, isCheckUnlocked, nextToIntroduce, standing)

{-| How well the user plays each scale and arpeggio from memory, worked out from recorded attempts by the same rule as sight-reading's standing, counting only the notes score.
Attempts of the `Again` kind do not count. Items are named by their ids.
-}

import Scales.Attempt exposing (Attempt)
import Scales.Item exposing (Item)


type Standing
    = ComingUp
    | BeingWorkedOn
    | PlayedWell


{-| The standing of the item with the given id.
-}
standing : String -> List Attempt -> Standing
standing _ _ =
    ComingUp


{-| The first of the level's items, in order, that is still coming up, if fewer than two items are being worked on.
-}
nextToIntroduce : List Item -> List Attempt -> Maybe Item
nextToIntroduce items _ =
    List.head items


{-| Whether every item of the level is played well.
-}
isCheckUnlocked : List Item -> List Attempt -> Bool
isCheckUnlocked _ _ =
    False


{-| Whether a level check's attempts pass, and the ids of the items that fell short.
-}
checkVerdict : List Attempt -> { passed : Bool, fellShort : List String }
checkVerdict _ =
    { passed = False, fellShort = [] }
