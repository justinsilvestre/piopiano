module SightReading.DetectPitch exposing (fiveFingerPosition, isChromatic, isOnLegerLines, isRaisedInMinor, isUnderOctaveSign, leaps, outsideFiveFingerPosition)

{-| Detectors for written accidentals and for the range a hand covers.
Each either returns the notes a pattern covers in an excerpt, or an empty list when the pattern is absent,
or tells whether the pattern covers a struck note.
-}

import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key, Letter(..))
import Score.KeySignature exposing (Mode(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Note, Step)
import SightReading.Detect as Detect exposing (NoteRef, Struck)


{-| The widest span, in semitones, of a five-finger position: a fifth.
-}
fifth : Int
fifth =
    7


{-| Whether a struck note is under an 8va or 8vb sign.
-}
isUnderOctaveSign : Struck -> Bool
isUnderOctaveSign each =
    each.note.octaveShift /= 0


{-| Whether a struck note's written sharp or flat differs from what the key signature gives its letter.
-}
hasAccidental : Struck -> Bool
hasAccidental each =
    each.note.spelling.alter /= keyAlter each.step.keySignature.fifths each.note.spelling.letter


{-| The sharp (1), flat (-1), or neither (0) that a key signature with the given sharps or flats applies to a letter.
-}
keyAlter : Int -> String -> Int
keyAlter count letter =
    if count > 0 && String.contains letter (String.left count "FCGDAEB") then
        1

    else if count < 0 && String.contains letter (String.left (negate count) "BEADGCF") then
        -1

    else
        0


{-| Whether a struck note's accidental raises the sixth or seventh note of a minor key, as music in minor keys usually does,
for example G sharp in A minor. The key is the one worked out from the notes, if one stands out.
-}
isRaisedInMinor : Maybe Key -> Struck -> Bool
isRaisedInMinor key each =
    case key of
        Just { tonic, mode } ->
            (mode == Minor)
                && List.member each.note.spelling.letter (raisedLetters tonic.letter)
                && (each.note.spelling.alter == keyAlter each.step.keySignature.fifths each.note.spelling.letter + 1)

        Nothing ->
            False


{-| Whether a struck note's accidental brings in a note from outside the key, rather than raising the sixth or seventh of a minor key.
-}
isChromatic : Maybe Key -> Struck -> Bool
isChromatic key each =
    hasAccidental each && not (isRaisedInMinor key each)


{-| The letters of the sixth and seventh notes of the scale on a tonic.
-}
raisedLetters : Letter -> List String
raisedLetters tonic =
    [ 5, 6 ] |> List.map (\degree -> String.slice (modBy 7 (letterIndex tonic + degree)) (modBy 7 (letterIndex tonic + degree) + 1) "CDEFGAB")


letterIndex : Letter -> Int
letterIndex letter =
    case letter of
        C ->
            0

        D ->
            1

        E ->
            2

        F ->
            3

        G ->
            4

        A ->
            5

        B ->
            6


{-| Whether a struck note is written on leger lines: from the A above the treble staff upwards or below middle C in the treble staff,
and from the E below the bass staff downwards or above middle C in the bass staff.
Middle C itself does not count, since five-finger positions at the first levels start or end on it.
-}
isOnLegerLines : Struck -> Bool
isOnLegerLines { step, note } =
    case note.hand of
        RightHand ->
            step.clefs.upper == Treble && (note.midi >= 81 || note.midi < 60)

        LeftHand ->
            step.clefs.lower == Bass && (note.midi <= 40 || note.midi > 60)


{-| The notes more than a fifth from the hand's previous notes.
When the previous step has a chord, the distance is to its nearest note.
-}
leaps : List Step -> List NoteRef
leaps =
    Detect.byHand
        (\hand steps ->
            let
                struckSteps =
                    Detect.inHandSteps hand steps
            in
            List.map2 leapRefs struckSteps (List.drop 1 struckSteps)
                |> List.concat
        )


leapRefs : ( Step, List Note ) -> ( Step, List Note ) -> List NoteRef
leapRefs ( _, previous ) ( step, notes ) =
    notes
        |> List.filter (\note -> List.all (\before -> abs (note.midi - before.midi) > fifth) previous)
        |> List.map (\note -> { stepIndex = step.index, midi = note.midi })


{-| Every struck note, when each hand's notes span at most a fifth.
-}
fiveFingerPosition : List Step -> List NoteRef
fiveFingerPosition steps =
    if List.all (\hand -> span (handMidis hand steps) <= fifth) [ RightHand, LeftHand ] then
        Detect.refsOf (Detect.struck steps)

    else
        []


{-| For each hand whose notes span more than a fifth, the notes outside the fifth above its lowest note in its first measure.
-}
outsideFiveFingerPosition : List Step -> List NoteRef
outsideFiveFingerPosition =
    Detect.byHand
        (\hand steps ->
            let
                struck =
                    List.filter (\each -> each.note.hand == hand) (Detect.struck steps)
            in
            if span (List.map (.note >> .midi) struck) > fifth then
                List.filter (isOutside (positionBottom struck)) struck |> Detect.refsOf

            else
                []
        )


positionBottom : List Struck -> Int
positionBottom struck =
    case struck of
        first :: _ ->
            struck
                |> List.filter (\each -> each.step.measureIndex == first.step.measureIndex)
                |> List.map (.note >> .midi)
                |> List.minimum
                |> Maybe.withDefault first.note.midi

        [] ->
            0


isOutside : Int -> Struck -> Bool
isOutside bottom each =
    each.note.midi < bottom || each.note.midi > bottom + fifth


handMidis : Hand -> List Step -> List Int
handMidis hand steps =
    Detect.struck steps
        |> List.filter (\each -> each.note.hand == hand)
        |> List.map (.note >> .midi)


span : List Int -> Int
span midis =
    Maybe.map2 (-) (List.maximum midis) (List.minimum midis)
        |> Maybe.withDefault 0
