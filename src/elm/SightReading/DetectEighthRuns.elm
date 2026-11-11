module SightReading.DetectEighthRuns exposing (Strike, inFours, inPairs, isPlainEighth, isRightAfter, minimumRun, runsOf)

{-| Detectors for eighth notes, told apart by whether they come in runs.
A run is a series of a hand's eighth notes, each starting where the one before ends, across barlines; a chord counts as one note.
A rest, a tie, or a note of another value ends a run.
-}

import List.Extra
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Step)
import Set
import SightReading.Detect as Detect exposing (NoteRef)
import SightReading.DetectRhythm as DetectRhythm


{-| A step at which one hand strikes notes, with the notes it strikes there.
-}
type alias Strike =
    ( Step, List Note )


{-| The fewest eighth notes in a row that count as a run.
-}
minimumRun : Int
minimumRun =
    4


{-| The eighth notes of runs of at least `minimumRun` strikes.
-}
inFours : List Step -> List NoteRef
inFours =
    Detect.byHand
        (\hand steps ->
            runsOf (Detect.inHandSteps hand steps)
                |> List.filter (\run -> List.length run >= minimumRun)
                |> List.concat
                |> List.concatMap eighthRefs
        )


{-| The struck eighth notes outside such runs, including tied eighth notes and those in tuplets.
-}
inPairs : List Step -> List NoteRef
inPairs steps =
    let
        inRuns =
            inFours steps |> List.map (\each -> ( each.stepIndex, each.midi )) |> Set.fromList
    in
    Detect.struckWhere (DetectRhythm.hasValue Eighth 0) steps
        |> List.filter (\each -> not (Set.member ( each.stepIndex, each.midi ) inRuns))
        |> Detect.unique


{-| The runs, of any length, among one hand's strikes in order.
-}
runsOf : List Strike -> List (List Strike)
runsOf strikes =
    List.Extra.groupWhile (\before after -> isEighth before && isEighth after && isRightAfter before after) strikes
        |> List.map (\( first, rest ) -> first :: rest)
        |> List.filter (List.head >> Maybe.map isEighth >> Maybe.withDefault False)


eighthRefs : Strike -> List NoteRef
eighthRefs ( step, notes ) =
    List.filter (isPlainEighth step) notes |> List.map (\note -> { stepIndex = step.index, midi = note.midi })


{-| Whether a strike holds an eighth note that can be part of a run.
-}
isEighth : Strike -> Bool
isEighth ( step, notes ) =
    List.any (isPlainEighth step) notes


{-| An undotted eighth note outside a tuplet that sounds for just its written length, so that no tie carries it on.
-}
isPlainEighth : Step -> Note -> Bool
isPlainEighth step note =
    DetectRhythm.hasValue Eighth 0 { step = step, note = note }
        && (note.tuplet == Nothing)
        && (abs (note.durationWholeNotes - eighthLength) < 1.0e-6)


{-| Whether the second strike begins just when an eighth note of the first ends.
-}
isRightAfter : Strike -> Strike -> Bool
isRightAfter ( before, _ ) ( after, _ ) =
    abs (before.timestamp + eighthLength - after.timestamp) < 1.0e-6


eighthLength : Float
eighthLength =
    0.125
