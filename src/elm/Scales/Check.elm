module Scales.Check exposing (choose)

{-| The items of a scales level check.
-}

import Random
import Scales.Item as Item exposing (Item)
import Scales.Kind as Kind exposing (Kind)


{-| Picks one item for each kind the level's items cover, skipping kinds an earlier pick already covers, and returns the seed it leaves.
-}
choose : Random.Seed -> List Item -> ( List Item, Random.Seed )
choose seed items =
    List.foldl (pickForKind items) ( [], seed ) (kindsOf items)
        |> Tuple.mapFirst List.reverse


pickForKind : List Item -> Kind -> ( List Item, Random.Seed ) -> ( List Item, Random.Seed )
pickForKind items kind ( picked, seed ) =
    let
        candidates =
            List.filter (isOfKind kind) items
    in
    if List.any (isOfKind kind) picked || List.isEmpty candidates then
        ( picked, seed )

    else
        Random.step (Random.int 0 (List.length candidates - 1)) seed
            |> Tuple.mapFirst (\index -> List.take 1 (List.drop index candidates) ++ picked)


isOfKind : Kind -> Item -> Bool
isOfKind kind item =
    List.any (\other -> Kind.id other == Kind.id kind) (Item.kinds item)


{-| The kinds the items belong to, in order of first appearance.
-}
kindsOf : List Item -> List Kind
kindsOf items =
    List.foldl
        (\kind kept ->
            if List.any (\other -> Kind.id other == Kind.id kind) kept then
                kept

            else
                kept ++ [ kind ]
        )
        []
        (List.concatMap Item.kinds items)
