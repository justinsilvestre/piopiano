module Score.Cadences exposing (Cadence, find)

{-| Finds strong authentic cadences: places where the music comes to a clear close in its key,
with the tonic chord arriving over the tonic in the bass right after the dominant chord.
They are found from the notes alone, beat by beat.

  - **Local keys.** The key of the music in windows of 4, 8, and 16 measures ending with each measure
    gives up to three possible tonics there.
  - **Harmony.** A beat is a tonic chord when the tonic sounds and the notes of the tonic chord
    (counting both thirds) fill at least 60% of its sounding time, and a dominant chord when the
    leading tone or the second degree sounds and the notes of the dominant seventh chord fill 60%.
    A candidate is a tonic chord with the tonic lowest, right after a dominant chord.
  - **Signs of closing.** A candidate earns a point for each of these: the melody lands on the tonic;
    the melody note is held longer than usual; the upper staff rests after it; the tonic chord lasts two beats;
    the arrival falls in the fourth bar of a group of four; it lies in the last two measures.
  - **Selection.** Candidates with four points or more count. The best one in each measure is kept,
    and any that another within three measures outscores is dropped.

Half cadences, which end on the dominant, are not looked for, since this method finds almost none of them.

-}

import Array exposing (Array)
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Measure as Measure
import Score.Outline as Outline exposing (Outline, Sounding)


{-| A cadence closing in `key`, arriving in the measure at position `measure`.
-}
type alias Cadence =
    { measure : Int
    , key : Key
    , points : Int
    }


type alias Beat =
    { measure : Int
    , time : Float
    , length : Float
    }


{-| The window lengths, in measures, over which local keys are worked out.
-}
keyWindows : List Int
keyWindows =
    [ 4, 8, 16 ]


chordShare : Float
chordShare =
    0.6


strongPoints : Int
strongPoints =
    4


{-| How many measures apart two cadences may be for the stronger one to replace the weaker.
-}
spacing : Int
spacing =
    3


epsilon : Float
epsilon =
    1.0e-6


find : Outline -> List Cadence
find outline =
    let
        beats =
            Array.fromList (beatGrid outline)

        keys =
            Array.initialize (Array.length outline) (localKeys outline)
    in
    List.range 1 (Array.length beats - 1)
        |> List.filterMap (candidateAt outline beats keys)
        |> List.filter (\cadence -> cadence.points >= strongPoints)
        |> strongestPerMeasure
        |> strongestNearby



-- BEATS AND NOTES


{-| Every beat of every measure. A short measure that completes the bar before it, or a pickup, has its beats placed
as if it ended where the bar does, so that its beats line up with the time signature.
-}
beatGrid : Outline -> List Beat
beatGrid outline =
    Array.toList outline
        |> List.Extra.indexedFoldl
            (\position facts ( previousShort, beats ) ->
                let
                    measure =
                        facts.measure

                    length =
                        Measure.beatLength measure

                    short =
                        Measure.isPickup measure

                    offset =
                        if short && (position == 0 || previousShort) then
                            Measure.nominalLength measure - measure.length

                        else
                            0

                    first =
                        fractionalPart (-offset / length) * length
                in
                ( short, beats ++ beatsFrom measure.index measure.start measure.length length first )
            )
            ( False, [] )
        |> Tuple.second


beatsFrom : Int -> Float -> Float -> Float -> Float -> List Beat
beatsFrom index start measureLength beatLength position =
    if position < measureLength - epsilon then
        { measure = index, time = start + position, length = beatLength } :: beatsFrom index start measureLength beatLength (position + beatLength)

    else
        []


fractionalPart : Float -> Float
fractionalPart value =
    value - toFloat (floor value)


notesIn : Outline -> Int -> List Sounding
notesIn outline position =
    Outline.facts position outline |> Maybe.map .sounding |> Maybe.withDefault []


{-| The notes sounding at any moment during a beat.
-}
sounding : Outline -> Beat -> List Sounding
sounding outline beat =
    notesIn outline beat.measure
        |> List.filter (\note -> note.start < beat.time + beat.length - epsilon && note.end > beat.time + epsilon)


{-| The top upper-staff note sounding at the start of the beat, or else the top one struck during it.
-}
melody : List Sounding -> Beat -> Maybe Int
melody notes beat =
    let
        upper =
            List.filter (\note -> note.hand == RightHand) notes
    in
    case List.filter (\note -> note.start <= beat.time + epsilon) upper of
        [] ->
            List.maximum (List.map .midi upper)

        atStart ->
            List.maximum (List.map .midi atStart)


{-| How much of a beat's sounding time each pitch class takes, listed by semitones above the tonic.
-}
shares : List Sounding -> Beat -> Int -> Array Float
shares notes beat tonic =
    let
        end =
            beat.time + beat.length

        totals =
            List.foldl
                (\note -> addAt (modBy 12 (note.midi - tonic)) (min note.end end - max note.start beat.time))
                (Array.repeat 12 0)
                notes

        whole =
            List.sum (Array.toList totals)
    in
    if whole > 0 then
        Array.map (\total -> total / whole) totals

    else
        totals


addAt : Int -> Float -> Array Float -> Array Float
addAt position amount values =
    Array.set position (amount + (Array.get position values |> Maybe.withDefault 0)) values


shareOf : List Int -> Array Float -> Float
shareOf degrees values =
    List.map (\degree -> Array.get degree values |> Maybe.withDefault 0) degrees |> List.sum



-- HARMONY


{-| The keys found over each window of measures ending with this one, at most one for each tonic.
-}
localKeys : Outline -> Int -> List Key
localKeys outline position =
    keyWindows
        |> List.filterMap (\window -> KeyFinding.ofSteps (Outline.stepsIn (position - window + 1) position outline))
        |> List.Extra.uniqueBy (\key -> Key.pitchClassOf key.tonic)


isTonicChord : Array Float -> Bool
isTonicChord values =
    shareOf [ 0 ] values > 0 && shareOf [ 0, 3, 4, 7 ] values >= chordShare


isDominantChord : Array Float -> Bool
isDominantChord values =
    shareOf [ 11, 2 ] values > 0 && shareOf [ 7, 11, 2, 5 ] values >= chordShare


candidateAt : Outline -> Array Beat -> Array (List Key) -> Int -> Maybe Cadence
candidateAt outline beats keys index =
    Maybe.map2
        (\beat previous ->
            let
                notes =
                    sounding outline beat

                previousNotes =
                    sounding outline previous

                isArrival key =
                    let
                        tonic =
                            Key.pitchClassOf key.tonic
                    in
                    (List.minimum (List.map .midi notes) |> Maybe.map (\bass -> modBy 12 (bass - tonic) == 0) |> Maybe.withDefault False)
                        && isTonicChord (shares notes beat tonic)
                        && isDominantChord (shares previousNotes previous tonic)
            in
            Array.get beat.measure keys
                |> Maybe.withDefault []
                |> List.Extra.find isArrival
                |> Maybe.map (\key -> { measure = beat.measure, key = key, points = List.length (List.filter identity (cues outline beats index key)) })
        )
        (Array.get index beats)
        (Array.get (index - 1) beats)
        |> Maybe.andThen identity



-- SIGNS OF CLOSING


cues : Outline -> Array Beat -> Int -> Key -> List Bool
cues outline beats index key =
    case Array.get index beats of
        Nothing ->
            []

        Just beat ->
            let
                tonic =
                    Key.pitchClassOf key.tonic

                ( upperWait, typicalGap ) =
                    wait outline beat

                isTonicAt position =
                    Array.get position beats |> Maybe.map (\other -> isTonicChord (shares (sounding outline other) other tonic)) |> Maybe.withDefault False
            in
            [ melody (sounding outline beat) beat |> Maybe.map (\pitch -> modBy 12 (pitch - tonic) == 0) |> Maybe.withDefault False
            , upperWait >= max (1.5 * typicalGap) 1 - epsilon
            , restFollows outline beat
            , isTonicAt index && isTonicAt (index + 1)
            , modBy 4 (beat.measure - firstFullMeasure outline) == 3
            , Outline.lastIndex outline - beat.measure <= 1
            ]


firstFullMeasure : Outline -> Int
firstFullMeasure outline =
    case Outline.facts 0 outline of
        Just facts ->
            if Measure.isPickup facts.measure then
                1

            else
                0

        Nothing ->
            0


{-| How many beats pass before the upper staff strikes again after this beat,
and the typical gap, in beats, between its notes just before it.
-}
wait : Outline -> Beat -> ( Float, Float )
wait outline beat =
    let
        onsets =
            List.range (beat.measure - 1) (beat.measure + 1)
                |> List.concatMap (notesIn outline)
                |> List.filter (\note -> note.struck && note.hand == RightHand)
                |> List.map .start
                |> List.sort
                |> List.Extra.unique

        before =
            (List.filter (\onset -> onset < beat.time - epsilon) onsets |> List.reverse |> List.take 8 |> List.reverse) ++ [ beat.time ]

        gaps =
            List.map2 (-) (List.drop 1 before) before |> List.sort

        typical =
            List.Extra.getAt (List.length gaps // 2) gaps |> Maybe.withDefault beat.length

        waited =
            List.Extra.find (\onset -> onset > beat.time + epsilon) onsets
                |> Maybe.map (\onset -> onset - beat.time)
                |> Maybe.withDefault (4 * beat.length)
    in
    ( waited / beat.length, typical / beat.length )


{-| Whether the upper staff falls silent after the note it sounds at this beat, before its next note.
-}
restFollows : Outline -> Beat -> Bool
restFollows outline beat =
    let
        upper =
            List.concatMap (notesIn outline) [ beat.measure, beat.measure + 1 ]
                |> List.filter (\note -> note.hand == RightHand)
    in
    case List.filter (\note -> note.start > beat.time + epsilon) upper |> List.map .start |> List.minimum of
        Just next ->
            let
                held =
                    upper
                        |> List.filter (\note -> note.start <= beat.time + epsilon && note.end > beat.time)
                        |> List.map .end
                        |> List.maximum
                        |> Maybe.withDefault beat.time
            in
            held < next - epsilon

        Nothing ->
            False



-- SELECTION


strongestPerMeasure : List Cadence -> List Cadence
strongestPerMeasure cadences =
    cadences
        |> List.Extra.groupWhile (\a b -> a.measure == b.measure)
        |> List.map
            (\( first, rest ) ->
                List.foldl
                    (\next best ->
                        if next.points >= best.points then
                            next

                        else
                            best
                    )
                    first
                    rest
            )


strongestNearby : List Cadence -> List Cadence
strongestNearby cadences =
    let
        outscores other cadence =
            other.points > cadence.points || (other.points == cadence.points && other.measure > cadence.measure)
    in
    List.filter
        (\cadence -> not (List.any (\other -> abs (other.measure - cadence.measure) > 0 && abs (other.measure - cadence.measure) <= spacing && outscores other cadence) cadences))
        cadences
