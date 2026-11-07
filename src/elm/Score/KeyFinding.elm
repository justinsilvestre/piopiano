module Score.KeyFinding exposing (ofPiece, ofSteps)

{-| Works out the key of music from its notes, in the usual way for written music.
It measures how long each pitch class sounds (a pitch class is a note name regardless of octave, such as every C),
compares that with typical distributions for each of the 24 major and minor keys,
and favors the two keys that match the key signature.
When no key stands out clearly, the result is no key.

The tuning constants are checked against a reference set of scores whose keys are known.

-}

import Dict
import List.Extra
import Score.Key as Key exposing (Key)
import Score.KeyProfile as KeyProfile exposing (KeyProfile)
import Score.KeySignature exposing (Mode(..))
import Score.Step exposing (Note, Step)


{-| The key of a range of steps, such as a section, or nothing when no key stands out clearly.
-}
ofSteps : List Step -> Maybe Key
ofSteps steps =
    let
        struck =
            List.concatMap struckNotes steps
    in
    if soundingLength struck < minimumWholeNotes then
        Nothing

    else
        let
            fifths =
                predominantFifths struck
        in
        bestCandidate (candidates fifths (pitchClassDurations struck))
            |> Maybe.map (spell fifths)


{-| The key of a whole piece: taken from the score when it states the mode of its opening signature,
and otherwise worked out with the most weight on how the piece begins and ends.
-}
ofPiece : List Step -> Maybe Key
ofPiece steps =
    case List.head steps |> Maybe.andThen statedKey of
        Nothing ->
            detectedKeyOfPiece steps

        stated ->
            stated


{-| The reference distributions that measured pitch classes are compared with.
Bellman–Budge is used rather than Aarden–Essen, whose minor profile often mistakes a major key for its relative minor.
-}
profile : KeyProfile
profile =
    KeyProfile.bellmanBudge


{-| How much is added to the correlation of the two keys that match the key signature in effect.
-}
signatureBonus : Float
signatureBonus =
    0.1


{-| How far the best key's score must stand above the next best's for a key to be shown.
-}
margin : Float
margin =
    0.05


{-| The shortest stretch of music, in whole notes from the first note's start to the last note's end,
whose key is worked out.
-}
minimumWholeNotes : Float
minimumWholeNotes =
    2


{-| The share of a piece's length that counts as its opening, and likewise as its closing.
-}
outerShare : Float
outerShare =
    0.15


type alias Candidate =
    { pitchClass : Int
    , mode : Mode
    , score : Float
    }


{-| The notes struck at a step, leaving out continuations of tied notes,
since a tie's first note already carries the combined length.
-}
struckNotes : Step -> List ( Step, Note )
struckNotes step =
    step.notes
        |> List.filter (not << .tiedFromPrevious)
        |> List.map (Tuple.pair step)


soundingLength : List ( Step, Note ) -> Float
soundingLength struck =
    Maybe.map2 (-)
        (List.maximum (List.map (\( step, note ) -> step.timestamp + note.durationWholeNotes) struck))
        (List.minimum (List.map (\( step, _ ) -> step.timestamp) struck))
        |> Maybe.withDefault 0


{-| How long each pitch class sounds in total, in whole notes, starting from C.
-}
pitchClassDurations : List ( Step, Note ) -> List Float
pitchClassDurations struck =
    List.range 0 11
        |> List.map
            (\pitchClass ->
                struck
                    |> List.filter (\( _, note ) -> modBy 12 note.midi == pitchClass)
                    |> List.map (\( _, note ) -> note.durationWholeNotes)
                    |> List.sum
            )


{-| The number of sharps or flats in the key signature under which the notes sound longest.
-}
predominantFifths : List ( Step, Note ) -> Int
predominantFifths struck =
    struck
        |> List.foldl
            (\( step, note ) -> Dict.update step.keySignature.fifths (Maybe.withDefault 0 >> (+) note.durationWholeNotes >> Just))
            Dict.empty
        |> Dict.toList
        |> List.Extra.maximumBy Tuple.second
        |> Maybe.map Tuple.first
        |> Maybe.withDefault 0


candidates : Int -> List Float -> List Candidate
candidates fifths durations =
    List.range 0 11
        |> List.concatMap (\pitchClass -> [ candidate fifths durations Major pitchClass, candidate fifths durations Minor pitchClass ])


candidate : Int -> List Float -> Mode -> Int -> Candidate
candidate fifths durations mode pitchClass =
    let
        reference =
            if mode == Major then
                profile.major

            else
                profile.minor

        bonus =
            if Key.pitchClassOf (Key.fromSignature mode fifths).tonic == pitchClass then
                signatureBonus

            else
                0
    in
    { pitchClass = pitchClass
    , mode = mode
    , score = KeyProfile.correlation durations (KeyProfile.rotated pitchClass reference) + bonus
    }


bestCandidate : List Candidate -> Maybe Candidate
bestCandidate all =
    case List.sortBy (\each -> -each.score) all of
        best :: runnerUp :: _ ->
            if best.score - runnerUp.score >= margin then
                Just best

            else
                Nothing

        _ ->
            Nothing


{-| Spells a key as the signature does when it is one of the signature's two keys,
and otherwise with as few sharps or flats as possible, leaning towards the signature's sharps or flats on a tie.
-}
spell : Int -> Candidate -> Key
spell fifths found =
    let
        options =
            List.range -7 7
                |> List.filter (\option -> Key.pitchClassOf (Key.fromSignature found.mode option).tonic == found.pitchClass)

        chosen =
            if List.member fifths options then
                fifths

            else
                options
                    |> List.Extra.minimumBy (\option -> ( abs option, leaningAway fifths option ))
                    |> Maybe.withDefault 0
    in
    Key.fromSignature found.mode chosen


{-| 0 when a signature leans the same way as the predominant one (sharps when it has sharps, otherwise flats), and 1 otherwise.
-}
leaningAway : Int -> Int -> Int
leaningAway predominant option =
    if (option > 0) == (predominant > 0) then
        0

    else
        1


statedKey : Step -> Maybe Key
statedKey step =
    Maybe.map (\mode -> Key.fromSignature mode step.keySignature.fifths) step.keySignature.mode


{-| The key the piece's opening and closing agree on, or else the key of the whole piece.
The opening and closing each cover a share of the piece's length, but never less than the minimum length a key needs.
-}
detectedKeyOfPiece : List Step -> Maybe Key
detectedKeyOfPiece steps =
    let
        timestamps =
            List.map .timestamp steps

        start =
            List.minimum timestamps |> Maybe.withDefault 0

        end =
            List.maximum timestamps |> Maybe.withDefault 0

        portion =
            max minimumWholeNotes (outerShare * (end - start))

        opening =
            ofSteps (List.filter (\step -> step.timestamp < start + portion) steps)

        closing =
            ofSteps (List.filter (\step -> step.timestamp >= end - portion) steps)
    in
    case ( opening, closing ) of
        ( Just openingKey, Just closingKey ) ->
            if Key.isSameKey openingKey closingKey then
                opening

            else
                ofSteps steps

        _ ->
            ofSteps steps
