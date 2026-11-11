module SightReading.DetectRhythm exposing (asWritten, dottedPair, hasArticulation, hasOrnament, hasValue, isInKeySignature, isInTime, isInTriplet, pairRefs, rests, tied)

{-| Detectors for patterns of key and time signature, note values, rests, and markings on notes.
Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
or tells whether the pattern covers a struck note.
-}

import Dict exposing (Dict)
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Articulation, NoteValue)
import Score.Step exposing (Note, Rest, Step)
import SightReading.Detect as Detect exposing (NoteRef, Struck)


{-| Whether a note is struck while the key signature has the given number of sharps (positive) or flats (negative).
-}
isInKeySignature : Int -> Struck -> Bool
isInKeySignature count each =
    each.step.keySignature.fifths == count


{-| Whether a note is struck while the given time signature is in effect, given as beats and the value of one beat.
-}
isInTime : Int -> Int -> Struck -> Bool
isInTime beats beatType each =
    each.step.timeSignature.beats == beats && each.step.timeSignature.beatType == beatType


{-| Whether a struck note is written with the given value and number of dots.
-}
hasValue : NoteValue -> Int -> Struck -> Bool
hasValue value dots each =
    isWritten value dots each.note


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


{-| The notes of a dotted note of the first value and an undotted note of the second struck right after it by the same hand, or none when the two strikes are not such a pair.
-}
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
        |> List.reverse


{-| Keeps the latest struck note of each pitch and records the struck note behind each tied continuation, the latest first.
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
    ( Dict.union struckHere latest, List.reverse continued ++ starts )


{-| For each rest that passes the test, the first notes the resting hand strikes after it.
A rest that fills a pickup measure, which is shorter than its time signature, is not taken as a whole-measure rest, since it is written with its own value.
-}
rests : (Rest -> Bool) -> List Step -> List NoteRef
rests isCounted steps =
    (restRefs isCounted RightHand steps ++ restRefs isCounted LeftHand steps)
        |> Detect.unique


{-| The first notes a hand strikes after each of its rests that passes the test, in no particular order.
"After" means at a step with a higher index, and "first" means first in the order of the steps,
so each rest's notes are those of the first step in the order of the steps whose index exceeds every index before it and the rest's own.
-}
restRefs : (Rest -> Bool) -> Hand -> List Step -> List NoteRef
restRefs isCounted hand steps =
    let
        restIndexes =
            steps
                |> List.filter (\step -> List.any (\rest -> rest.hand == hand && isCounted (asWritten step rest)) step.rests)
                |> List.map .index
                |> List.sort
    in
    firstStruckAfterEach restIndexes (increasingStrikes (Detect.inHandSteps hand steps)) []


{-| The strikes whose step index is higher than that of every strike before them.
-}
increasingStrikes : List ( Step, List Note ) -> List ( Step, List Note )
increasingStrikes strikes =
    List.foldl
        (\( step, notes ) ( highest, kept ) ->
            case highest of
                Just index ->
                    if step.index > index then
                        ( Just step.index, ( step, notes ) :: kept )

                    else
                        ( highest, kept )

                Nothing ->
                    ( Just step.index, ( step, notes ) :: kept )
        )
        ( Nothing, [] )
        strikes
        |> Tuple.second
        |> List.reverse


{-| For each index, in increasing order, the notes of the first of the increasing strikes that comes after it.
-}
firstStruckAfterEach : List Int -> List ( Step, List Note ) -> List NoteRef -> List NoteRef
firstStruckAfterEach indexes strikes found =
    case indexes of
        index :: laterIndexes ->
            case List.Extra.dropWhile (\( step, _ ) -> step.index <= index) strikes of
                (( step, notes ) :: _) as remaining ->
                    firstStruckAfterEach laterIndexes remaining (refsAt step notes ++ found)

                [] ->
                    found

        [] ->
            found


{-| A rest as written at a step: one that fills a measure shorter than its time signature, as a pickup is, is not taken as a whole-measure rest.
-}
asWritten : Step -> Rest -> Rest
asWritten step rest =
    { rest | wholeMeasure = rest.wholeMeasure && rest.durationWholeNotes >= toFloat step.timeSignature.beats / toFloat step.timeSignature.beatType - 1.0e-6 }


hasArticulation : Articulation -> Struck -> Bool
hasArticulation marking each =
    List.member marking each.note.articulations


isInTriplet : Struck -> Bool
isInTriplet each =
    each.note.tuplet == Just 3


{-| Whether a struck note has an ornament or a tremolo, which MusicXML writes as an ornament, or is preceded by grace notes.
-}
hasOrnament : Struck -> Bool
hasOrnament each =
    each.note.ornament /= Nothing || each.note.tremolo /= Nothing


{-| Whether a note is struck with the given value and dots. A note with a tremolo is played as many quicker notes, so it has no single value.
-}
isWritten : NoteValue -> Int -> Note -> Bool
isWritten value dots note =
    note.value == value && note.dots == dots && not note.tiedFromPrevious && note.tremolo == Nothing


refsAt : Step -> List Note -> List NoteRef
refsAt step =
    List.map (\note -> { stepIndex = step.index, midi = note.midi })
