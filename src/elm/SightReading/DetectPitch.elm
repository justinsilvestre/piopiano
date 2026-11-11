module SightReading.DetectPitch exposing (fiveFingerPosition, hasAccidental, isChromatic, isOnLegerLines, isRaisedInMinor, isUnderOctaveSign, leapRefs, leaps, legerLinesInUsualClef, legerLinesMoved, mostLegerLines, outsideFiveFingerPosition)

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


{-| Whether a struck note is written on leger lines, as `legerLineCount` counts them.
-}
isOnLegerLines : Struck -> Bool
isOnLegerLines each =
    legerLineCount each > 0


{-| The most leger lines that any note struck in an excerpt is written on, as `legerLineCount` counts them.
-}
mostLegerLines : List Step -> Int
mostLegerLines steps =
    Detect.struck steps
        |> List.map legerLineCount
        |> List.maximum
        |> Maybe.withDefault 0


{-| How many leger lines a struck note is written on, above or below its hand's staff under the clef in effect there.
A note under an octave sign is judged where it is printed.
Middle C counts as none, since five-finger positions at the first levels start or end on it.
A note on a staff in a clef other than treble or bass also counts as none.
-}
legerLineCount : Struck -> Int
legerLineCount { step, note } =
    linesOutside (clefOf note.hand step) (staffPosition note)


{-| How many leger lines a struck note would be written on once moved by the given number of octaves, up when positive, counted as `legerLineCount` counts them.
-}
legerLinesMoved : Int -> Struck -> Int
legerLinesMoved octaves { step, note } =
    linesOutside (clefOf note.hand step) (staffPosition note + 7 * octaves)


{-| An estimate of how many leger lines a note needs in its hand's usual clef, treble for the right hand and bass for the left, given only its MIDI number.
A black key is read as a sharp.
-}
legerLinesInUsualClef : Hand -> Int -> Int
legerLinesInUsualClef hand midi =
    let
        clef =
            case hand of
                RightHand ->
                    Treble

                LeftHand ->
                    Bass

        letter =
            List.drop (modBy 12 midi) [ 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6 ] |> List.head |> Maybe.withDefault 0
    in
    linesOutside clef (7 * (midi // 12 - 1) + letter)


linesOutside : Clef -> Int -> Int
linesOutside clef position =
    case outerLines clef of
        Just ( bottom, top ) ->
            if position == middleC then
                0

            else
                max 0 ((position - top) // 2) + max 0 ((bottom - position) // 2)

        Nothing ->
            0


clefOf : Hand -> Step -> Clef
clefOf hand step =
    case hand of
        RightHand ->
            step.clefs.upper

        LeftHand ->
            step.clefs.lower


{-| The positions of a clef's bottom and top staff lines, counted as `staffPosition` counts them.
-}
outerLines : Clef -> Maybe ( Int, Int )
outerLines clef =
    case clef of
        Treble ->
            -- E4 and F5
            Just ( 30, 38 )

        Bass ->
            -- G2 and A3
            Just ( 18, 26 )

        OtherClef ->
            Nothing


middleC : Int
middleC =
    28


{-| The printed position of a note, counted in lines and spaces upwards from the C four octaves below middle C.
-}
staffPosition : Note -> Int
staffPosition note =
    let
        natural =
            note.midi - 12 * note.octaveShift - note.spelling.alter
    in
    7 * (natural // 12 - 1) + spelledLetterIndex note.spelling.letter


spelledLetterIndex : String -> Int
spelledLetterIndex letter =
    String.indexes letter "CDEFGAB" |> List.head |> Maybe.withDefault 0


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


{-| The notes struck at a step more than a fifth from every note the same hand struck at the step before.
-}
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
