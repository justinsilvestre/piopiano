module SightReading.DetectRhythm exposing (articulation, dottedPair, fifths, noteValue, rests, tied, time, triplets, withOrnaments)

{-| Detectors for patterns of key and time signature, note values, rests, and markings on notes.
Each returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent.
-}

import Dict exposing (Dict)
import Score.Hand exposing (Hand)
import Score.Notation exposing (Articulation, NoteValue)
import Score.Step exposing (Note, Rest, Step)
import SightReading.Detect as Detect exposing (NoteRef)


{-| Every struck note while the key signature has the given number of sharps (positive) or flats (negative).
-}
fifths : Int -> List Step -> List NoteRef
fifths count =
    Detect.struckWhere (\each -> each.step.keySignature.fifths == count)


{-| Every struck note while the given time signature is in effect, given as beats and the value of one beat.
-}
time : Int -> Int -> List Step -> List NoteRef
time beats beatType =
    Detect.struckWhere (\each -> each.step.timeSignature == { beats = beats, beatType = beatType })


{-| The struck notes written with the given value and number of dots.
-}
noteValue : NoteValue -> Int -> List Step -> List NoteRef
noteValue value dots =
    Detect.struckWhere (\each -> isWritten value dots each.note)


{-| A dotted note of the first value followed, in the same hand, by an undotted note of the second, as in a dotted quarter and an eighth.
Covers both notes.
-}
dottedPair : NoteValue -> NoteValue -> List Step -> List NoteRef
dottedPair long short =
    Detect.byHand
        (\hand steps ->
            let
                struckSteps =
                    Detect.inHandSteps hand steps
            in
            List.map2 (pairRefs long short) struckSteps (List.drop 1 struckSteps)
                |> List.concat
        )


pairRefs : NoteValue -> NoteValue -> ( Step, List Note ) -> ( Step, List Note ) -> List NoteRef
pairRefs long short ( firstStep, firstNotes ) ( nextStep, nextNotes ) =
    let
        longs =
            List.filter (isWritten long 1) firstNotes

        shorts =
            List.filter (isWritten short 0) nextNotes
    in
    if List.isEmpty longs || List.isEmpty shorts then
        []

    else
        refsAt firstStep longs ++ refsAt nextStep shorts


{-| The notes that start a tie: for each note held over by a tie, the struck note it continues.
-}
tied : List Step -> List NoteRef
tied =
    Detect.byHand (\hand steps -> tieStarts hand steps)


tieStarts : Hand -> List Step -> List NoteRef
tieStarts hand steps =
    steps
        |> List.foldl (tieStep hand) ( Dict.empty, [] )
        |> Tuple.second


{-| Keeps the latest struck note of each pitch and records the struck note behind each tied continuation.
-}
tieStep : Hand -> Step -> ( Dict Int NoteRef, List NoteRef ) -> ( Dict Int NoteRef, List NoteRef )
tieStep hand step ( latest, starts ) =
    let
        notes =
            List.filter (\note -> note.hand == hand) step.notes

        continued =
            notes
                |> List.filter .tiedFromPrevious
                |> List.filterMap (\note -> Dict.get note.midi latest)

        struckHere =
            notes
                |> List.filter (not << .tiedFromPrevious)
                |> List.map (\note -> ( note.midi, { stepIndex = step.index, midi = note.midi } ))
                |> Dict.fromList
    in
    ( Dict.union struckHere latest, starts ++ continued )


{-| For each rest that passes the test, the first notes the resting hand strikes after it.
-}
rests : (Rest -> Bool) -> List Step -> List NoteRef
rests isCounted steps =
    steps
        |> List.concatMap (\step -> List.filter isCounted step.rests |> List.map (\rest -> ( step.index, rest.hand )))
        |> List.concatMap (\( index, hand ) -> firstStruckAfter index hand steps)
        |> Detect.unique


firstStruckAfter : Int -> Hand -> List Step -> List NoteRef
firstStruckAfter index hand steps =
    steps
        |> List.filter (\step -> step.index > index)
        |> Detect.inHandSteps hand
        |> List.head
        |> Maybe.map (\( step, notes ) -> refsAt step notes)
        |> Maybe.withDefault []


{-| The struck notes carrying the given articulation.
-}
articulation : Articulation -> List Step -> List NoteRef
articulation marking =
    Detect.struckWhere (\each -> List.member marking each.note.articulations)


triplets : List Step -> List NoteRef
triplets =
    Detect.struckWhere (\each -> each.note.tuplet == Just 3)


{-| The struck notes with an ornament, or preceded by grace notes.
-}
withOrnaments : List Step -> List NoteRef
withOrnaments =
    Detect.struckWhere (\each -> each.note.ornament /= Nothing)


isWritten : NoteValue -> Int -> Note -> Bool
isWritten value dots note =
    note.value == value && note.dots == dots && not note.tiedFromPrevious


refsAt : Step -> List Note -> List NoteRef
refsAt step =
    List.map (\note -> { stepIndex = step.index, midi = note.midi })
