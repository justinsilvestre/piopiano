module SightReading.PatternSet exposing (PatternSet, capacity, fromIds, fromWords, intersect, isEmpty, isSubsetOf, member, toIds, toWords, union)

{-| A set of pattern ids, kept as bits so that sets can be compared quickly and stored in a few numbers.
Each pattern of the catalog has the bit of its position in the catalog, so a change to the catalog's order changes the stored sets.
Ids that are not in the catalog are left out.
-}

import Array exposing (Array)
import Bitwise
import Dict exposing (Dict)
import SightReading.Pattern as Pattern


{-| Two numbers of 30 bits each, which stay within the range of JavaScript's bitwise operations and are never negative.
-}
type PatternSet
    = PatternSet Int Int


bitsPerWord : Int
bitsPerWord =
    30


{-| The number of patterns a set can hold.
-}
capacity : Int
capacity =
    2 * bitsPerWord


positions : Dict String Int
positions =
    Pattern.catalog |> List.indexedMap (\position pattern -> ( pattern.id, position )) |> Dict.fromList


ids : Array String
ids =
    Pattern.catalog |> List.map .id |> Array.fromList


empty : PatternSet
empty =
    PatternSet 0 0


fromIds : List String -> PatternSet
fromIds patternIds =
    List.foldl (\id set -> Dict.get id positions |> Maybe.map (\position -> union (single position) set) |> Maybe.withDefault set) empty patternIds


single : Int -> PatternSet
single position =
    if position < bitsPerWord then
        PatternSet (Bitwise.shiftLeftBy position 1) 0

    else
        PatternSet 0 (Bitwise.shiftLeftBy (position - bitsPerWord) 1)


{-| The ids in the set, in catalog order.
-}
toIds : PatternSet -> List String
toIds set =
    List.range 0 (Array.length ids - 1)
        |> List.filter (\position -> not (isEmpty (intersect (single position) set)))
        |> List.filterMap (\position -> Array.get position ids)


member : String -> PatternSet -> Bool
member id set =
    Dict.get id positions |> Maybe.map (\position -> not (isEmpty (intersect (single position) set))) |> Maybe.withDefault False


union : PatternSet -> PatternSet -> PatternSet
union (PatternSet low high) (PatternSet otherLow otherHigh) =
    PatternSet (Bitwise.or low otherLow) (Bitwise.or high otherHigh)


intersect : PatternSet -> PatternSet -> PatternSet
intersect (PatternSet low high) (PatternSet otherLow otherHigh) =
    PatternSet (Bitwise.and low otherLow) (Bitwise.and high otherHigh)


isEmpty : PatternSet -> Bool
isEmpty (PatternSet low high) =
    low == 0 && high == 0


{-| Whether every id of the first set is in the second.
-}
isSubsetOf : PatternSet -> PatternSet -> Bool
isSubsetOf (PatternSet low high) (PatternSet otherLow otherHigh) =
    Bitwise.and low otherLow == low && Bitwise.and high otherHigh == high


{-| The set as two numbers, for storage.
-}
toWords : PatternSet -> ( Int, Int )
toWords (PatternSet low high) =
    ( low, high )


{-| The set from the two numbers `toWords` gives.
-}
fromWords : Int -> Int -> PatternSet
fromWords =
    PatternSet
