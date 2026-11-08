module Score.Returns exposing (Return, find)

{-| Finds passages that return from earlier in a piece, as written or in another key.

Two measures match when at least 80% of their struck notes agree in onset and pitch,
either as written or with every note moved by the interval between the two measures' lowest notes.
A return is a run of at least four matching measures, compared with the earliest passage it matches.

-}

import Array exposing (Array)
import Score.Outline as Outline exposing (Outline)


{-| A passage of `length` measures beginning at position `start` that repeats the passage beginning at `original`.
`shift` is how many semitones the first measure is moved by, 0 when it returns in the same key,
and `exact` tells whether every measure returns note for note.
-}
type alias Return =
    { start : Int
    , original : Int
    , length : Int
    , shift : Int
    , exact : Bool
    }


{-| The fewest measures a passage must span to count as a return.
-}
minimumLength : Int
minimumLength =
    4


{-| The share of notes two measures must have in common to match.
-}
similarity : Float
similarity =
    0.8


type alias Fingerprint =
    { notes : List Int
    , count : Int
    , lowest : Int
    }


find : Outline -> List Return
find outline =
    let
        prints =
            Array.map (\facts -> fingerprint facts.fingerprint) outline
    in
    List.range 1 (Outline.lastIndex outline)
        |> List.filterMap (returnAt prints)


fingerprint : List Int -> Fingerprint
fingerprint notes =
    { notes = notes
    , count = List.length notes
    , lowest = List.map Outline.pitchOf notes |> List.minimum |> Maybe.withDefault 0
    }


{-| The return beginning at a measure, compared with the earliest passage it repeats, if any.
A measure that continues a match of the measure before it does not begin a return.
-}
returnAt : Array Fingerprint -> Int -> Maybe Return
returnAt prints start =
    List.range 0 (start - 1)
        |> firstJust
            (\original ->
                if matches prints (start - 1) (original - 1) then
                    Nothing

                else
                    let
                        length =
                            runLength prints start original 0
                    in
                    if length >= minimumLength then
                        Just (describe prints start original length)

                    else
                        Nothing
            )


runLength : Array Fingerprint -> Int -> Int -> Int -> Int
runLength prints start original run =
    if original + run < start && matches prints (start + run) (original + run) then
        runLength prints start original (run + 1)

    else
        run


describe : Array Fingerprint -> Int -> Int -> Int -> Return
describe prints start original length =
    let
        pairs =
            List.range 0 (length - 1) |> List.filterMap (\offset -> Maybe.map2 Tuple.pair (Array.get (original + offset) prints) (Array.get (start + offset) prints))

        shift =
            case pairs of
                ( earlier, later ) :: _ ->
                    if isSimilar 0 earlier later then
                        0

                    else
                        later.lowest - earlier.lowest

                [] ->
                    0
    in
    { start = start
    , original = original
    , length = length
    , shift = shift
    , exact = List.all (\( earlier, later ) -> earlier.notes == later.notes) pairs
    }


matches : Array Fingerprint -> Int -> Int -> Bool
matches prints later earlier =
    case ( Array.get earlier prints, Array.get later prints ) of
        ( Just a, Just b ) ->
            isSimilar 0 a b || (b.lowest /= a.lowest && isSimilar (b.lowest - a.lowest) a b)

        _ ->
            False


{-| Whether two measures share enough notes once the first is moved by `shift` semitones.
-}
isSimilar : Int -> Fingerprint -> Fingerprint -> Bool
isSimilar shift a b =
    let
        larger =
            toFloat (max a.count b.count)
    in
    a.count > 0 && b.count > 0 && toFloat (min a.count b.count) >= similarity * larger && toFloat (shared (transposed shift a.notes) b.notes 0) >= similarity * larger


transposed : Int -> List Int -> List Int
transposed shift notes =
    if shift == 0 then
        notes

    else
        List.map ((+) shift) notes


{-| How many notes two sorted lists have in common, counting repeated notes as often as both lists have them.
-}
shared : List Int -> List Int -> Int -> Int
shared first second count =
    case ( first, second ) of
        ( x :: xs, y :: ys ) ->
            if x == y then
                shared xs ys (count + 1)

            else if x < y then
                shared xs second count

            else
                shared first ys count

        _ ->
            count


firstJust : (a -> Maybe b) -> List a -> Maybe b
firstJust toMaybe items =
    case items of
        [] ->
            Nothing

        item :: rest ->
            case toMaybe item of
                Just found ->
                    Just found

                Nothing ->
                    firstJust toMaybe rest
