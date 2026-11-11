module SightReading.Part.Pitches exposing (Pitches, empty, fromList, member, size, union)

{-| A set of MIDI numbers kept as bits, which joins two sets far faster than `Set` does.
-}

import Bitwise


{-| One word of 30 bits for each 30 MIDI numbers from 0.
-}
type Pitches
    = Pitches (List Int)


bitsPerWord : Int
bitsPerWord =
    30


empty : Pitches
empty =
    Pitches (List.repeat 5 0)


fromList : List Int -> Pitches
fromList midis =
    List.foldl insert empty midis


insert : Int -> Pitches -> Pitches
insert midi (Pitches words) =
    Pitches (List.indexedMap (\word value -> ifWord word midi (Bitwise.or value (bitOf midi)) value) words)


ifWord : Int -> Int -> Int -> Int -> Int
ifWord word midi changed value =
    if word == midi // bitsPerWord then
        changed

    else
        value


bitOf : Int -> Int
bitOf midi =
    Bitwise.shiftLeftBy (modBy bitsPerWord midi) 1


union : Pitches -> Pitches -> Pitches
union (Pitches a) (Pitches b) =
    Pitches (List.map2 Bitwise.or a b)


member : Int -> Pitches -> Bool
member midi (Pitches words) =
    List.drop (midi // bitsPerWord) words |> List.head |> Maybe.map (\value -> Bitwise.and value (bitOf midi) /= 0) |> Maybe.withDefault False


size : Pitches -> Int
size (Pitches words) =
    List.foldl (\value total -> total + countBits value) 0 words


countBits : Int -> Int
countBits value =
    if value == 0 then
        0

    else
        1 + countBits (Bitwise.and value (value - 1))
