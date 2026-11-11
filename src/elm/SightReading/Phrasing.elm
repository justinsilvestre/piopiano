module SightReading.Phrasing exposing (Tonality, addSounding, endsOnChromatic, endsOnChromaticAt, endsOnLeadingNote, endsOnLeadingNoteAt, restShare, restShareWith, silentDownbeats, tonalityOf)

{-| Measures how a hand's part of an excerpt starts, ends, and fills its length,
so that a scrap that rests on its downbeats, a part made mostly of rests, or one that stops on a note leading elsewhere can be told apart from a phrase.
-}

import List.Extra
import Score.Hand exposing (Hand)
import Score.Key as Key exposing (Key)
import Score.KeySignature exposing (Mode(..))
import Score.Step exposing (Note, Step)


{-| The key an excerpt's notes are judged against: the pitch class of its tonic, from 0 for C, and its mode when the mode is known.
-}
type alias Tonality =
    { tonic : Int
    , mode : Maybe Mode
    }


{-| The key worked out from the notes, or, when none stands out, the major key of the key signature with its mode left open.
-}
tonalityOf : Maybe Key -> Int -> Tonality
tonalityOf key fifths =
    case key of
        Just found ->
            { tonic = Key.pitchClassOf found.tonic, mode = Just found.mode }

        Nothing ->
            { tonic = modBy 12 (7 * fifths), mode = Nothing }


{-| The share of the steps' length, from the start of their first measure to the end of their last, in which the hand sounds nothing.
-}
restShare : Hand -> List Step -> Float
restShare hand steps =
    case ( List.head steps, List.Extra.last steps ) of
        ( Just first, Just last ) ->
            restShareWith first last (soundingLength hand steps)

        _ ->
            0


{-| The share of the length from the start of the first step's measure to the end of the last step's measure in which the hand sounds nothing,
given how long it sounds.
-}
restShareWith : Step -> Step -> Float -> Float
restShareWith first last sounding =
    let
        length =
            last.measureStart + nominalLength last - first.measureStart
    in
    if length <= 0 then
        0

    else
        clamp 0 1 (1 - sounding / length)


nominalLength : Step -> Float
nominalLength step =
    toFloat step.timeSignature.beats / toFloat step.timeSignature.beatType


{-| How long the hand sounds at least one note, counting overlapping notes once. The steps are in time order.
-}
soundingLength : Hand -> List Step -> Float
soundingLength hand steps =
    List.foldl (\step sounding -> List.foldl (\note -> addSounding ( step.timestamp, step.timestamp + note.durationWholeNotes )) sounding (notesOf hand step)) ( 0, -1 ) steps
        |> Tuple.first


{-| Adds a note, as the times it starts and ends, to how long the hand has sounded so far and how far its sound has reached.
-}
addSounding : ( Float, Float ) -> ( Float, Float ) -> ( Float, Float )
addSounding ( noteStart, end ) ( total, reached ) =
    let
        start =
            max noteStart reached
    in
    if end > start then
        ( total + end - start, end )

    else
        ( total, reached )


{-| How many full measures the hand sounds nothing on the downbeat of, neither striking a note there nor holding one over it.
A pickup measure at the start, when the steps begin with one, is left out. The steps are in time order.
-}
silentDownbeats : Bool -> Hand -> List Step -> Int
silentDownbeats hasPickup hand steps =
    List.foldl (tallyDownbeat hand) { measureStart = Nothing, measures = 0, heldUntil = -1, silent = [] } steps
        |> .silent
        |> List.filter (\measure -> measure > 1 || not hasPickup)
        |> List.length


{-| `measures` counts the measures met so far, and `silent` lists those, counted from 1, whose downbeat the hand leaves silent.
-}
type alias DownbeatTally =
    { measureStart : Maybe Float
    , measures : Int
    , heldUntil : Float
    , silent : List Int
    }


tallyDownbeat : Hand -> Step -> DownbeatTally -> DownbeatTally
tallyDownbeat hand step tally =
    let
        notes =
            notesOf hand step

        isNewMeasure =
            case tally.measureStart of
                Just start ->
                    start /= step.measureStart

                Nothing ->
                    True

        measures =
            tally.measures + boolToInt isNewMeasure

        isSounding =
            tally.heldUntil > step.measureStart + tolerance || (abs (step.timestamp - step.measureStart) < tolerance && not (List.isEmpty notes))
    in
    { measureStart = Just step.measureStart
    , measures = measures
    , heldUntil = max tally.heldUntil (List.foldl (\note latest -> max latest (step.timestamp + note.durationWholeNotes)) -1 notes)
    , silent =
        if isNewMeasure && not isSounding then
            measures :: tally.silent

        else
            tally.silent
    }


{-| Whether the last notes the hand strikes include one from outside the key.
A mode with a minor third is read as minor, and any other as major.
In a minor key the raised sixth and seventh belong to the key; when the mode is open, so does the raised seventh of the relative minor.
-}
endsOnChromatic : Tonality -> Hand -> List Step -> Bool
endsOnChromatic tonality hand steps =
    endsOnChromaticAt tonality (lastStruck hand steps)


{-| Whether the given last notes struck include one from outside the key.
-}
endsOnChromaticAt : Tonality -> List Int -> Bool
endsOnChromaticAt tonality midis =
    List.any (\midi -> not (List.member (degreeOf tonality midi) (scaleOf tonality.mode))) midis


{-| Whether the lowest of the last notes the hand strikes is the key's leading note, the note a half step below the tonic, which asks to go on.
-}
endsOnLeadingNote : Tonality -> Hand -> List Step -> Bool
endsOnLeadingNote tonality hand steps =
    endsOnLeadingNoteAt tonality (lastStruck hand steps)


{-| Whether the lowest of the given last notes struck is the key's leading note.
-}
endsOnLeadingNoteAt : Tonality -> List Int -> Bool
endsOnLeadingNoteAt tonality midis =
    case List.minimum midis of
        Just lowest ->
            List.member (degreeOf tonality lowest) (leadingNotesOf tonality.mode)

        Nothing ->
            False


{-| Semitones above the tonic, within an octave.
-}
degreeOf : Tonality -> Int -> Int
degreeOf tonality midi =
    modBy 12 (midi - tonality.tonic)


scaleOf : Maybe Mode -> List Int
scaleOf mode =
    case mode of
        Nothing ->
            [ 0, 2, 4, 5, 7, 8, 9, 11 ]

        Just found ->
            if List.member found [ Minor, Aeolian, Dorian, Phrygian ] then
                [ 0, 2, 3, 5, 7, 8, 9, 10, 11 ]

            else
                [ 0, 2, 4, 5, 7, 9, 11 ]


{-| The leading note, and when the mode is open, also that of the relative minor.
-}
leadingNotesOf : Maybe Mode -> List Int
leadingNotesOf mode =
    case mode of
        Nothing ->
            [ 11, 8 ]

        Just _ ->
            [ 11 ]


lastStruck : Hand -> List Step -> List Int
lastStruck hand steps =
    List.reverse steps
        |> List.Extra.findMap (notesOf hand >> List.filter (not << .tiedFromPrevious) >> List.map .midi >> nonEmpty)
        |> Maybe.withDefault []


nonEmpty : List a -> Maybe (List a)
nonEmpty items =
    if List.isEmpty items then
        Nothing

    else
        Just items


notesOf : Hand -> Step -> List Note
notesOf hand step =
    List.filter (\note -> note.hand == hand) step.notes


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0


tolerance : Float
tolerance =
    1.0e-6
