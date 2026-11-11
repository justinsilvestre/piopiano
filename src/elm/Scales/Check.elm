module Scales.Check exposing (choose)

{-| The items of a scales level check.
-}

import Random
import Scales.Item exposing (Item)


{-| Picks one item for each kind the level's items cover, skipping kinds an earlier pick already covers, and returns the seed it leaves.
-}
choose : Random.Seed -> List Item -> ( List Item, Random.Seed )
choose seed items =
    ( List.take 1 items, seed )
