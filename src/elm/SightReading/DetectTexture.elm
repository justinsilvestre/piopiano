module SightReading.DetectTexture exposing (chords, clefChanges, handsInTurn, handsTogether, isInFourPartStep, isShort, isSpread, pickup)

{-| Detectors for how the hands share the music, for chords, and for the layout of measures and staves.
Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
or tells whether the pattern covers a struck note.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef)
import Score.Step exposing (Clefs, Step)
import SightReading.Detect as Detect exposing (NoteRef, Struck)


{-| Every struck note, when each measure has notes in one hand only and the hand changes at least once.
-}
handsInTurn : List Step -> List NoteRef
handsInTurn steps =
    let
        handsPerMeasure =
            List.map (List.map (.note >> .hand) >> List.Extra.unique) (measures steps)
    in
    if List.all (\hands -> List.length hands <= 1) handsPerMeasure && List.length (List.Extra.unique (List.concat handsPerMeasure)) == 2 then
        Detect.refsOf (Detect.struck steps)

    else
        []


{-| The struck notes of the measures in which both hands strike notes.
-}
handsTogether : List Step -> List NoteRef
handsTogether steps =
    measures steps
        |> List.filter (\notes -> List.length (List.Extra.unique (List.map (.note >> .hand) notes)) == 2)
        |> List.concatMap Detect.refsOf


{-| The struck notes grouped by measure, in order.
-}
measures : List Step -> List (List Struck)
measures steps =
    Detect.struck steps
        |> List.Extra.groupWhile (\a b -> a.step.measureIndex == b.step.measureIndex)
        |> List.map (\( first, rest ) -> first :: rest)


{-| The notes of every step at which one hand strikes a number of notes that passes the test, such as exactly two.
-}
chords : (Int -> Bool) -> List Step -> List NoteRef
chords isCounted =
    Detect.byHand
        (\hand steps ->
            Detect.inHandSteps hand steps
                |> List.filter (\( _, notes ) -> isCounted (List.length notes))
                |> List.concatMap (\( step, notes ) -> List.map (\note -> { stepIndex = step.index, midi = note.midi }) notes)
        )


{-| Whether a note is struck at a step at which each hand strikes two notes.
-}
isInFourPartStep : Struck -> Bool
isInFourPartStep { step } =
    countIn RightHand step == 2 && countIn LeftHand step == 2


countIn : Hand -> Step -> Int
countIn hand step =
    List.length (List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes)


{-| Whether a struck note belongs to a chord marked to be spread.
-}
isSpread : Struck -> Bool
isSpread each =
    each.note.isSpread


{-| For each clef change on a staff after the first step, the first notes the staff's hand strikes from the change on.
-}
clefChanges : List Step -> List NoteRef
clefChanges steps =
    (changesOn .upper RightHand steps ++ changesOn .lower LeftHand steps)
        |> Detect.unique


changesOn : (Clefs -> Clef) -> Hand -> List Step -> List NoteRef
changesOn staff hand steps =
    List.map2 (\previous step -> staff previous.clefs /= staff step.clefs) steps (List.drop 1 steps)
        |> List.indexedMap Tuple.pair
        |> List.filter Tuple.second
        |> List.concatMap (\( position, _ ) -> firstStruckBy hand (List.drop (position + 1) steps))


firstStruckBy : Hand -> List Step -> List NoteRef
firstStruckBy hand steps =
    Detect.inHandSteps hand steps
        |> List.head
        |> Maybe.map (\( step, notes ) -> List.map (\note -> { stepIndex = step.index, midi = note.midi }) notes)
        |> Maybe.withDefault []


{-| The struck notes of the first measure, when it begins after its downbeat or is shorter than its time signature.
-}
pickup : List Step -> List NoteRef
pickup steps =
    case steps of
        first :: _ ->
            let
                firstMeasure =
                    List.filter (\step -> step.measureIndex == first.measureIndex) steps
            in
            if isShort first (measureEnd firstMeasure steps) then
                Detect.refsOf (Detect.struck firstMeasure)

            else
                []

        [] ->
            []


{-| Whether a measure that begins at the given step and ends at the given time begins after its downbeat or is shorter than its time signature.
-}
isShort : Step -> Float -> Bool
isShort first end =
    let
        written =
            toFloat first.timeSignature.beats / toFloat first.timeSignature.beatType
    in
    first.timestamp - first.measureStart > tolerance || end - first.measureStart < written - tolerance


{-| Where the first measure ends: where the next one starts, or else where its last sound ends.
-}
measureEnd : List Step -> List Step -> Float
measureEnd firstMeasure steps =
    case List.drop (List.length firstMeasure) steps of
        next :: _ ->
            next.measureStart

        [] ->
            firstMeasure
                |> List.map (\step -> step.timestamp + longest step)
                |> List.maximum
                |> Maybe.withDefault 0


longest : Step -> Float
longest step =
    List.map .durationWholeNotes step.notes
        ++ List.map .durationWholeNotes step.rests
        |> List.maximum
        |> Maybe.withDefault 0


tolerance : Float
tolerance =
    1.0e-6
