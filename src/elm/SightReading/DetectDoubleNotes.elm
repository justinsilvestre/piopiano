module SightReading.DetectDoubleNotes exposing (doubleNotes, isQuickDouble, isRightAfter, minimumRun, twoNoteChords)

{-| Detectors for double notes: a hand moving through several two-note intervals of a third or a sixth in a row, at a quick pace.
A two-note interval that is not part of such a run is a two-note chord.
-}

import List.Extra
import Score.Step exposing (Note, Step)
import Set
import SightReading.Detect as Detect exposing (NoteRef)
import SightReading.DetectTexture as DetectTexture


{-| The notes of every run of at least three consecutive two-note thirds or sixths of eighth-note length or shorter in one hand.
-}
doubleNotes : List Step -> List NoteRef
doubleNotes =
    Detect.byHand
        (\hand steps ->
            Detect.inHandSteps hand steps
                |> List.filter (Tuple.second >> isQuickDouble)
                |> runsOf
                |> List.concat
                |> List.concatMap (\( step, notes ) -> List.map (\note -> { stepIndex = step.index, midi = note.midi }) notes)
        )


{-| The notes where one hand strikes exactly two, apart from those in double notes.
-}
twoNoteChords : List Step -> List NoteRef
twoNoteChords steps =
    let
        double =
            doubleNotes steps |> List.map (\each -> ( each.stepIndex, each.midi )) |> Set.fromList
    in
    DetectTexture.chords (\count -> count == 2) steps
        |> List.filter (\each -> not (Set.member ( each.stepIndex, each.midi ) double))


{-| The fewest strikes that make a run of double notes.
-}
minimumRun : Int
minimumRun =
    3


{-| The runs, of at least the shortest length that counts, among one hand's strikes of quick double notes, in order.
-}
runsOf : List ( Step, List Note ) -> List (List ( Step, List Note ))
runsOf quickDoubles =
    List.Extra.groupWhile isRightAfter quickDoubles
        |> List.map (\( first, rest ) -> first :: rest)
        |> List.filter (\run -> List.length run >= minimumRun)


{-| Whether the notes one hand strikes together are a third or a sixth of an eighth note's length or shorter.
-}
isQuickDouble : List Note -> Bool
isQuickDouble notes =
    case notes of
        [ low, high ] ->
            List.member (abs (high.midi - low.midi)) [ 3, 4, 8, 9 ]
                && List.all (\each -> each.durationWholeNotes <= 0.125 + 1.0e-6) notes

        _ ->
            False


{-| Whether the second step begins just when the notes of the first end.
-}
isRightAfter : ( Step, List Note ) -> ( Step, List Note ) -> Bool
isRightAfter ( before, notes ) ( after, _ ) =
    abs (before.timestamp + longest notes - after.timestamp) < 1.0e-6


longest : List Note -> Float
longest notes =
    notes |> List.map .durationWholeNotes |> List.maximum |> Maybe.withDefault 0
