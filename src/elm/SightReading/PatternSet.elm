module SightReading.PatternSet exposing (PatternSet, capacity, fromIds, fromWords, intersect, isEmpty, isSubsetOf, member, toIds, toWords, union)

{-| A set of pattern ids, kept as bits so that sets can be compared quickly and stored in a few numbers.
Each pattern of the catalog has the bit of its position in the catalog, so a change to the catalog's order changes the stored sets.
Ids that are not in the catalog are left out.
-}

import Array exposing (Array)
import Bitwise
import Dict exposing (Dict)
import SightReading.Pattern as Pattern


{-| Three numbers of 30 bits each, lowest positions first, which stay within the range of JavaScript's bitwise operations and are never negative.
-}
type PatternSet
    = PatternSet Int Int Int


bitsPerWord : Int
bitsPerWord =
    30


{-| The number of patterns a set can hold.
-}
capacity : Int
capacity =
    3 * bitsPerWord


positions : Dict String Int
positions =
    Pattern.catalog |> List.indexedMap (\position pattern -> ( pattern.id, position )) |> Dict.fromList


ids : Array String
ids =
    Pattern.catalog |> List.map .id |> Array.fromList


empty : PatternSet
empty =
    PatternSet 0 0 0


fromIds : List String -> PatternSet
fromIds patternIds =
    List.foldl (\id set -> Dict.get id positions |> Maybe.map (\position -> union (single position) set) |> Maybe.withDefault set) empty patternIds


single : Int -> PatternSet
single position =
    let
        bit =
            Bitwise.shiftLeftBy (modBy bitsPerWord position) 1
    in
    case position // bitsPerWord of
        0 ->
            PatternSet bit 0 0

        1 ->
            PatternSet 0 bit 0

        _ ->
            PatternSet 0 0 bit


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
union (PatternSet low middle high) (PatternSet otherLow otherMiddle otherHigh) =
    PatternSet (Bitwise.or low otherLow) (Bitwise.or middle otherMiddle) (Bitwise.or high otherHigh)


intersect : PatternSet -> PatternSet -> PatternSet
intersect (PatternSet low middle high) (PatternSet otherLow otherMiddle otherHigh) =
    PatternSet (Bitwise.and low otherLow) (Bitwise.and middle otherMiddle) (Bitwise.and high otherHigh)


isEmpty : PatternSet -> Bool
isEmpty (PatternSet low middle high) =
    low == 0 && middle == 0 && high == 0


{-| Whether every id of the first set is in the second.
-}
isSubsetOf : PatternSet -> PatternSet -> Bool
isSubsetOf (PatternSet low middle high) (PatternSet otherLow otherMiddle otherHigh) =
    Bitwise.and low otherLow == low && Bitwise.and middle otherMiddle == middle && Bitwise.and high otherHigh == high


{-| The set as numbers of 30 bits each, lowest positions first, for storage.
Trailing numbers that hold no ids are left out, so that the stored form only grows when the catalog does.
-}
toWords : PatternSet -> List Int
toWords (PatternSet low middle high) =
    [ high, middle, low ] |> dropZeros |> List.reverse


dropZeros : List Int -> List Int
dropZeros words =
    case words of
        0 :: rest ->
            dropZeros rest

        _ ->
            words


{-| The set from the numbers `toWords` gives. Missing numbers hold no ids.
-}
fromWords : List Int -> PatternSet
fromWords words =
    case words of
        [] ->
            empty

        [ low ] ->
            PatternSet low 0 0

        [ low, middle ] ->
            PatternSet low middle 0

        low :: middle :: high :: _ ->
            PatternSet low middle high
