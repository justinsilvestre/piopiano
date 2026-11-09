module SightReading.Fingerprint exposing (ofMeasures, ofSteps)

{-| Identifies the music of an excerpt whatever key it is in, so that a passage a piece plays more than once,
as a repeated verse or a theme brought back in another key, can be offered as one excerpt.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| A number made from where each note falls from the start of the first measure, how long it lasts, which hand plays it,
whether it is tied over, and how far it lies from the first note struck. Steps with the same music, moved to any key, give the same number.
-}
ofSteps : List Step -> Int
ofSteps steps =
    case ( List.head steps, firstMidi steps ) of
        ( Just first, Just reference ) ->
            List.foldl (\step hash -> List.foldl (mixNote first.measureStart reference step) hash step.notes) 17 steps

        _ ->
            0


{-| A number for each measure of the steps, made in the same way from the notes struck in it, where they fall from the start of the measure,
and how far they lie from the first note of all the steps. Steps with the same music, moved to any key, give the same numbers,
and steps that differ in one measure give numbers that differ only for that measure.
-}
ofMeasures : List Step -> List Int
ofMeasures steps =
    case firstMidi steps of
        Just reference ->
            List.Extra.groupWhile (\a b -> a.measureStart == b.measureStart) steps
                |> List.map (\( first, rest ) -> List.foldl (\step hash -> List.foldl (mixNote first.measureStart reference step) hash step.notes) 17 (first :: rest))

        Nothing ->
            []


firstMidi : List Step -> Maybe Int
firstMidi steps =
    List.concatMap .notes steps |> List.head |> Maybe.map .midi


mixNote : Float -> Int -> Step -> Note -> Int -> Int
mixNote start reference step note hash =
    List.foldl mix
        hash
        [ ticks (step.timestamp - start)
        , ticks note.durationWholeNotes
        , note.midi - reference
        , handNumber note.hand
        , boolToInt note.tiedFromPrevious
        ]


{-| Folds a number into the hash, keeping it well within the integers that JavaScript represents exactly.
-}
mix : Int -> Int -> Int
mix value hash =
    modBy 2147483647 (hash * 31 + value)


{-| A length in whole notes as a whole number of 1/192 parts, which counts triplets exactly.
-}
ticks : Float -> Int
ticks wholeNotes =
    round (wholeNotes * 192)


handNumber : Hand -> Int
handNumber hand =
    case hand of
        RightHand ->
            1

        LeftHand ->
            2


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0
