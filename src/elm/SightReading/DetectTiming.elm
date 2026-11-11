module SightReading.DetectTiming exposing (isSyncopated, isTempoChange, tempoChanges)

{-| Detectors for patterns that depend on where notes fall in the beat and on the speed of the beat.
Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
or tells whether the pattern covers a struck note.
-}

import Score.Step exposing (Step)
import SightReading.Detect as Detect exposing (NoteRef, Struck)


{-| Whether a struck note begins off the beat and is held past the next beat.
Notes in tuplets are left out, since their off-beat positions are the tuplet's own.
-}
isSyncopated : Struck -> Bool
isSyncopated { step, note } =
    let
        startBeat =
            (step.timestamp - step.measureStart) / step.beatLength

        endBeat =
            startBeat + note.durationWholeNotes / step.beatLength
    in
    note.tuplet == Nothing && isBetweenBeats startBeat && endBeat > toFloat (ceiling startBeat) + tolerance


isBetweenBeats : Float -> Bool
isBetweenBeats beat =
    let
        offset =
            beat - toFloat (floor beat)
    in
    offset > tolerance && offset < 1 - tolerance


{-| The notes struck at each step after the first where the tempo differs from the step before or words such as rit. mark a change,
or at the next step that strikes any if that step strikes none.
-}
tempoChanges : List Step -> List NoteRef
tempoChanges steps =
    List.map2 Tuple.pair steps (List.drop 1 steps)
        |> List.filter (\( previous, step ) -> isTempoChange previous step)
        |> List.concatMap (\( _, step ) -> firstStruckFrom step.index steps)


{-| Whether the tempo changes at a step from the step before, or words such as rit. mark a change there.
-}
isTempoChange : Step -> Step -> Bool
isTempoChange previous step =
    step.marksTempoChange || abs (step.bpm - previous.bpm) > bpmTolerance


firstStruckFrom : Int -> List Step -> List NoteRef
firstStruckFrom index steps =
    steps
        |> List.filter (\step -> step.index >= index)
        |> List.map (\step -> Detect.struckWhere (always True) [ step ])
        |> List.filter (not << List.isEmpty)
        |> List.head
        |> Maybe.withDefault []


tolerance : Float
tolerance =
    1.0e-6


{-| How far apart two tempos in beats per minute may be and still count as the same.
-}
bpmTolerance : Float
bpmTolerance =
    0.5
