module Score.Outline exposing (MeasureFacts, Outline, Sounding, build, facts, keyOf, lastIndex, pitchOf)

{-| The facts about each written measure that section suggestions are worked out from.
Repeats are expanded in the step model, so a repeated measure appears there more than once;
the outline keeps each written measure once, with the notes of its first time through,
placed on one timeline in written order.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import Score.Hand exposing (Hand)
import Score.Key exposing (Key)
import Score.KeyFinding as KeyFinding exposing (Tally)
import Score.Measure exposing (Measure)
import Score.Step exposing (Step)


type alias Outline =
    Array MeasureFacts


{-| A written measure with the steps of its first time through, retimed to written order,
the notes that sound during it, a fingerprint of the notes struck in it, and what finding its key needs.
-}
type alias MeasureFacts =
    { measure : Measure
    , steps : List Step
    , sounding : List Sounding
    , fingerprint : List Int
    , tally : Tally
    }


{-| A note on the written timeline, in whole notes. A note held across a barline sounds in each measure it reaches,
but is `struck` only in the measure where it begins.
-}
type alias Sounding =
    { start : Float
    , end : Float
    , midi : Int
    , hand : Hand
    , struck : Bool
    }


build : List Measure -> List Step -> Outline
build measures steps =
    let
        byMeasure =
            firstPasses measures steps
    in
    measures
        |> List.foldl
            (\measure ( heldOver, built ) ->
                let
                    own =
                        Dict.get measure.index byMeasure |> Maybe.withDefault []

                    struck =
                        List.concatMap soundingOf own

                    end =
                        measure.start + measure.length
                in
                ( List.filter (\note -> note.end > end + epsilon) (heldOver ++ struck)
                , { measure = measure
                  , steps = own
                  , sounding = List.map (\note -> { note | struck = False }) heldOver ++ struck
                  , fingerprint = fingerprintOf measure own
                  , tally = KeyFinding.tally own
                  }
                    :: built
                )
            )
            ( [], [] )
        |> Tuple.second
        |> List.reverse
        |> Array.fromList


facts : Int -> Outline -> Maybe MeasureFacts
facts =
    Array.get


lastIndex : Outline -> Int
lastIndex outline =
    Array.length outline - 1


{-| The key of an inclusive range of measure positions, if one stands out clearly.
-}
keyOf : Int -> Int -> Outline -> Maybe Key
keyOf first last outline =
    Array.slice (max 0 first) (last + 1) outline
        |> Array.toList
        |> List.map .tally
        |> KeyFinding.combine
        |> KeyFinding.ofTally


{-| The steps of each measure's first time through, keyed by measure position, with their timestamps moved to written order.
A measure's first time through ends when the steps move on to another measure.
-}
firstPasses : List Measure -> List Step -> Dict Int (List Step)
firstPasses measures steps =
    let
        starts =
            Dict.fromList (List.map (\measure -> ( measure.index, measure.start )) measures)

        keep step ( passes, current ) =
            if step.measureIndex /= current && Dict.member step.measureIndex passes then
                ( passes, -1 )

            else
                ( Dict.update step.measureIndex (Maybe.withDefault [] >> (::) (retimed starts step) >> Just) passes, step.measureIndex )
    in
    List.foldl keep ( Dict.empty, -1 ) steps
        |> Tuple.first
        |> Dict.map (\_ -> List.reverse)


retimed : Dict Int Float -> Step -> Step
retimed starts step =
    case Dict.get step.measureIndex starts of
        Just start ->
            { step | timestamp = start + step.timestamp - step.measureStart, measureStart = start }

        Nothing ->
            step


soundingOf : Step -> List Sounding
soundingOf step =
    step.notes
        |> List.filter (not << .tiedFromPrevious)
        |> List.map (\note -> { start = step.timestamp, end = step.timestamp + note.durationWholeNotes, midi = note.midi, hand = note.hand, struck = True })


{-| The notes struck in a measure as a sorted list of numbers, each standing for one note's onset within the measure and its pitch.
Two notes at the same onset a semitone apart differ by one, so adding an interval to every number transposes the measure.
-}
fingerprintOf : Measure -> List Step -> List Int
fingerprintOf measure steps =
    steps
        |> List.concatMap
            (\step ->
                step.notes
                    |> List.filter (not << .tiedFromPrevious)
                    |> List.map (\note -> round ((step.timestamp - measure.start) * onsetResolution) * pitchSpacing + note.midi)
            )
        |> List.sort


{-| The pitch of one note of a fingerprint.
-}
pitchOf : Int -> Int
pitchOf =
    modBy pitchSpacing


{-| Onsets are counted in units of this fraction of a whole note.
-}
onsetResolution : Float
onsetResolution =
    960


{-| Leaves room for any transposition between onsets, since MIDI pitches lie between 0 and 127.
-}
pitchSpacing : Int
pitchSpacing =
    1000


epsilon : Float
epsilon =
    1.0e-6
