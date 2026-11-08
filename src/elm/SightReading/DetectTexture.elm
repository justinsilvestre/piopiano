module SightReading.DetectTexture exposing (chords, clefChanges, fourPartChords, handsInTurn, handsTogether, pickup, spreadChords)

{-| Detectors for how the hands share the music, for chords, and for the layout of measures and staves.
Each returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef)
import Score.Step exposing (Step)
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


{-| The notes of every step at which each hand strikes two notes.
-}
fourPartChords : List Step -> List NoteRef
fourPartChords =
    Detect.struckWhere isInFourPartStep


isInFourPartStep : Struck -> Bool
isInFourPartStep { step } =
    countIn RightHand step == 2 && countIn LeftHand step == 2


countIn : Hand -> Step -> Int
countIn hand step =
    List.length (List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes)


{-| The struck notes of chords marked to be spread.
-}
spreadChords : List Step -> List NoteRef
spreadChords =
    Detect.struckWhere (\each -> each.note.isSpread)


{-| The struck notes on a staff at the first step after its clef changes.
-}
clefChanges : List Step -> List NoteRef
clefChanges steps =
    List.map2 (changedRefs .upper RightHand) steps (List.drop 1 steps)
        ++ List.map2 (changedRefs .lower LeftHand) steps (List.drop 1 steps)
        |> List.concat
        |> Detect.unique


changedRefs : ({ upper : Clef, lower : Clef } -> Clef) -> Hand -> Step -> Step -> List NoteRef
changedRefs staff hand previous step =
    if staff previous.clefs /= staff step.clefs then
        Detect.struckWhere (\each -> each.note.hand == hand) [ step ]

    else
        []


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
