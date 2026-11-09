module SightReading.Fingerprint exposing (ofSteps)

{-| Identifies the music of an excerpt whatever key it is in, so that a passage a piece plays more than once,
as a repeated verse or a theme brought back in another key, can be offered as one excerpt.
-}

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
