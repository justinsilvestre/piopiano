module SightReading.IrregularTuplets exposing (longest)

{-| Tuplets whose notes do not divide evenly among the beats they span, such as eleven eighth notes in the time of six, played over three quarter-note beats.
A beat here is the note value of the time signature's lower number, so a quarter note in 6/4 and an eighth note in 6/8.
-}

import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Step)


{-| The most notes in one irregular tuplet among the steps, or 0 when there is none.
-}
longest : List Step -> Int
longest steps =
    steps
        |> List.concatMap (\step -> List.filterMap (irregularCount (1 / toFloat step.timeSignature.beatType)) step.notes)
        |> List.maximum
        |> Maybe.withDefault 0


{-| The number of notes in the tuplet of a note struck here, when the tuplet's notes fall an uneven number to each beat.
A note that lasts at least its written length is left out, since a tie carries it on and its length no longer tells how many notes fill a beat.
-}
irregularCount : Float -> Note -> Maybe Int
irregularCount beat note =
    case ( note.tuplet, writtenLength note ) of
        ( Just count, Just written ) ->
            if not note.tiedFromPrevious && note.durationWholeNotes > 0 && note.durationWholeNotes < written - tolerance && not (isWhole (beat / note.durationWholeNotes)) then
                Just count

            else
                Nothing

        _ ->
            Nothing


isWhole : Float -> Bool
isWhole value =
    abs (value - toFloat (round value)) < 0.01


tolerance : Float
tolerance =
    1.0e-6


{-| The length the note's value and dots give it, in whole notes: each dot adds half of what the previous one added.
-}
writtenLength : Note -> Maybe Float
writtenLength note =
    Maybe.map (\length -> length * (2 - 0.5 ^ toFloat note.dots)) (valueLength note.value)


valueLength : NoteValue -> Maybe Float
valueLength value =
    case value of
        Whole ->
            Just 1

        Half ->
            Just 0.5

        Quarter ->
            Just 0.25

        Eighth ->
            Just 0.125

        Sixteenth ->
            Just 0.0625

        ThirtySecond ->
            Just 0.03125

        OtherValue ->
            Nothing
