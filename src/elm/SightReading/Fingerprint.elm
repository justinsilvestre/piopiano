module SightReading.Fingerprint exposing (Print, add, measurePrint, ofMeasure, ofRun)

{-| Identifies the music of an excerpt whatever key it is in, so that a passage a piece plays more than once,
as a repeated verse or a theme brought back in another key, can be offered as one excerpt.
Each measure is printed once, and the print of a run of measures is made from theirs.
-}

import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| The print of one measure's music. `hash` is made from where each note falls from the start of the measure, how long it lasts, which hand plays it,
whether it is tied over, and its MIDI number. Every number a note adds is multiplied by a power of 31,
so `pitchWeight`, what a note one semitone higher everywhere adds, lets the pitches be measured from any note afterwards.
`firstMidi` is the measure's first note.
-}
type alias Print =
    { hash : Int
    , pitchWeight : Int
    , firstMidi : Maybe Int
    }


ofMeasure : List Step -> Print
ofMeasure steps =
    let
        start =
            List.head steps |> Maybe.map .measureStart |> Maybe.withDefault 0

        values =
            List.concatMap (\step -> List.concatMap (noteValues start step) step.notes) steps
    in
    { hash = List.foldl mix seed values
    , pitchWeight = List.foldl (\value weight -> mix (boolToInt value) weight) 0 (List.indexedMap (\index _ -> modBy 5 index == 2) values)
    , firstMidi = List.concatMap .notes steps |> List.head |> Maybe.map .midi
    }


seed : Int
seed =
    17


noteValues : Float -> Step -> Note -> List Int
noteValues start step note =
    [ ticks (step.timestamp - start)
    , ticks note.durationWholeNotes
    , note.midi
    , handNumber note.hand
    , boolToInt note.tiedFromPrevious
    ]


{-| A measure's print as a number, with pitches measured from the given one, so that the same music in another key gives the same number
when it is measured from the corresponding note.
-}
measurePrint : Int -> Print -> Int
measurePrint reference print =
    modBy modulus (print.hash - modBy modulus (reference * print.pitchWeight))


{-| A number for the music of a run of measures, given their prints in order, with pitches measured from its first note.
Runs with the same music, moved to any key, give the same number, and a run with no notes gives 0.
-}
ofRun : List Print -> Int
ofRun prints =
    case List.filterMap .firstMidi prints |> List.head of
        Just reference ->
            List.foldl (measurePrint reference >> add) seed prints

        Nothing ->
            0


{-| Adds a measure's print, as `measurePrint` gives it, to the number for the measures before it, as `ofRun` does.
-}
add : Int -> Int -> Int
add =
    mix


{-| Folds a number into the hash, keeping it well within the integers that JavaScript represents exactly.
-}
mix : Int -> Int -> Int
mix value hash =
    modBy modulus (hash * 31 + value)


modulus : Int
modulus =
    2147483647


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
