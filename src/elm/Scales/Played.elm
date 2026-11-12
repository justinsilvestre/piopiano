module Scales.Played exposing (isPlayedFromScore)

{-| Whether a scale or arpeggio has been played through from its score, which it must be before it is offered from memory.
-}

import Scales.Attempt exposing (Attempt)


{-| True once the item, named by its id, has a run from the score through to its end.
An item already played from memory counts as well, since runs from the score were not recorded at first.
-}
isPlayedFromScore : String -> List Attempt -> Bool
isPlayedFromScore itemId attempts =
    List.any (\attempt -> attempt.itemId == itemId) attempts
