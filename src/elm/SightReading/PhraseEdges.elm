module SightReading.PhraseEdges exposing (Ending, Span, Strike, endsMidRun, endsMidRunWith, endsOnPickup, endsOnPickupWith, fillsMeasure, firstStrikeOn, isInSecondHalf, leadingRest, leadingRestWith, leadsOn, leadsOnWith, opensTiedIn, spanOf, startsOnTail, startsOnTailWith, strikeAt)

{-| Tells whether a hand's part of an excerpt starts and ends where a phrase does:
not after a long rest, not on the last note of the phrase before, not on the notes leading into the next phrase, and not in the middle of a run.
The steps are in time order, and a hand's notes count from where they are struck, with any notes tied to them.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (Key)
import Score.Measure exposing (TimeSignature)
import Score.Step exposing (Step)


{-| How long, as a share of a measure, the hand sounds nothing from the start of the first full measure; 0 when it starts in a pickup measure, and 1 when it plays nothing.
-}
leadingRest : Bool -> Hand -> List Step -> Float
leadingRest hasPickup hand steps =
    leadingRestWith (firstFullMeasure hasPickup steps) (List.head (firstStrikesOf 1 hand steps))


{-| The leading rest, given the first full measure and the hand's first strike.
-}
leadingRestWith : Maybe Span -> Maybe Strike -> Float
leadingRestWith firstFull firstStrike =
    case ( firstFull, firstStrike ) of
        ( Just measure, Just first ) ->
            max 0 ((first.start - measure.start) / measure.length)

        _ ->
            1


{-| Whether the hand opens with a single note struck on the first downbeat and then falls silent, as when an excerpt begins with the end of the phrase before:
the silence lasts a beat or more, or the next note falls off the beat, or a short first note is followed by a longer one.
-}
startsOnTail : Bool -> Hand -> List Step -> Bool
startsOnTail hasPickup hand steps =
    startsOnTailWith hasPickup (firstFullMeasure hasPickup steps) (firstStrikesOf 2 hand steps)


{-| Whether the hand opens on the tail of the phrase before, given the first full measure and the hand's first two strikes.
-}
startsOnTailWith : Bool -> Maybe Span -> List Strike -> Bool
startsOnTailWith hasPickup firstFull firstStrikes =
    case ( firstFull, firstStrikes ) of
        ( Just measure, first :: next :: _ ) ->
            let
                beat =
                    beatOf first.timeSignature
            in
            not hasPickup
                && (abs (first.start - measure.start) < tolerance)
                && (next.start > first.end + tolerance)
                && (first.end <= measure.start + measure.length + tolerance)
                && ((next.start - first.end >= beat - tolerance)
                        || isOffBeat next
                        || (first.length < beat - tolerance && next.length > first.length + tolerance)
                   )

        _ ->
            False


{-| Whether the hand ends on notes that lead into the next phrase: a last note no longer than a beat, struck in the second half of the last measure and lasting up to its end,
that follows a silence in that half or a longer note.
-}
endsOnPickup : Hand -> List Step -> Bool
endsOnPickup hand steps =
    let
        strikes =
            strikesOf hand steps
    in
    case ( lastMeasure steps, lastRun strikes, List.reverse strikes ) of
        ( Just measure, Just run, last :: earlier ) ->
            endsOnPickupWith measure (isInSecondHalf measure run.start) last (List.head earlier)

        _ ->
            False


{-| Whether the hand ends on notes leading into the next phrase, given the last measure, whether the hand's last run of notes starts in its second half,
and the hand's last strike and the one before it.
-}
endsOnPickupWith : Span -> Bool -> Strike -> Maybe Strike -> Bool
endsOnPickupWith measure runsInSecondHalf last before =
    isLeadIn measure last
        && (runsInSecondHalf || (Maybe.map (\earlier -> earlier.length > last.length + tolerance) before |> Maybe.withDefault False))


{-| Whether a time falls in the second half of a measure.
-}
isInSecondHalf : Span -> Float -> Bool
isInSecondHalf measure time =
    time - measure.start >= measure.length / 2 - tolerance


{-| Whether a strike falls in the second half of the measure, lasts up to its end, and is no longer than a beat.
-}
isLeadIn : Span -> Strike -> Bool
isLeadIn measure strike =
    isInSecondHalf measure strike.start
        && (strike.end >= measure.start + measure.length - tolerance)
        && (strike.length <= beatOf strike.timeSignature + tolerance)


{-| Whether the hand stops in the middle of a run: its last two notes are each shorter than a beat, follow each other without a break, and the last lasts up to the end of the excerpt.
-}
endsMidRun : Hand -> List Step -> Bool
endsMidRun hand steps =
    case ( lastMeasure steps, firstStrikesOf 2 hand (List.reverse steps) ) of
        ( Just measure, last :: before :: _ ) ->
            endsMidRunWith measure last before

        _ ->
            False


{-| Whether the hand stops in the middle of a run, given the last measure, the hand's last strike, and the one before it.
-}
endsMidRunWith : Span -> Strike -> Strike -> Bool
endsMidRunWith measure last before =
    (last.length < beatOf last.timeSignature - tolerance)
        && (before.length < beatOf before.timeSignature - tolerance)
        && (before.end >= last.start - tolerance)
        && (last.end >= measure.start + measure.length - tolerance)


{-| Whether the hand's first note, in steps as the score has them, is held over from before the first step, so that the excerpt opens on the tail of the phrase before.
-}
opensTiedIn : Hand -> List Step -> Bool
opensTiedIn hand steps =
    case steps of
        first :: _ ->
            List.any (\note -> note.hand == hand && note.tiedFromPrevious) first.notes

        [] ->
            False


{-| Whether the hand's part leads on into the music that follows it in the score, so that the excerpt stops where a phrase does not:
its last note is struck off a downbeat and tied past the end;
it sounds up to the end, and a dynamic that sets a new loudness, or a crescendo, begins in its last measure, which marks the start of a phrase;
it holds one note through the whole measure before last, which ends a phrase, and then plays several notes, none held through the last measure;
or its last note, no longer than a beat, is struck after the last downbeat and lasts to the end,
and the line moves on from it by step, in the direction it came, to the hand's next note on the following downbeat,
unless that note is the tonic of the given key, on which a phrase can end.
-}
leadsOn : Maybe Key -> Hand -> List Step -> List Step -> Bool
leadsOn key hand steps following =
    let
        strikes =
            strikesOf hand steps
    in
    case ( lastMeasure steps, List.reverse strikes ) of
        ( Just measure, last :: earlier ) ->
            leadsOnWith key
                hand
                { measure = measure
                , last = last
                , before = List.head earlier
                , setsOff = setsOffAfterHeldNote strikes
                , marksDynamic = marksDynamicIn measure steps
                , next = firstStrikeOn hand following
                }

        _ ->
            False


{-| How a hand's part ends: the last measure, the hand's last strike and the one before it,
whether it sets off after a held note, whether a dynamic is marked in the last measure, and the hand's first strike in the music after it, if on the downbeat.
-}
type alias Ending =
    { measure : Span
    , last : Strike
    , before : Maybe Strike
    , setsOff : Bool
    , marksDynamic : Bool
    , next : Maybe Strike
    }


{-| Whether the hand's part leads on into the music after it, given how it ends.
-}
leadsOnWith : Maybe Key -> Hand -> Ending -> Bool
leadsOnWith key hand { measure, last, before, setsOff, marksDynamic, next } =
    ((last.end > measure.start + measure.length + tolerance) && abs (last.start - last.measureStart) > tolerance)
        || (marksDynamic && last.end >= measure.start + measure.length - tolerance)
        || setsOff
        || (runsOn measure last
                && not (isTonic key hand last)
                && runsByStep hand before last next
           )


{-| Whether the measure before last holds a single strike through its whole length, and the last measure holds several, none of them through its whole length.
-}
setsOffAfterHeldNote : List Strike -> Bool
setsOffAfterHeldNote strikes =
    let
        measures =
            List.Extra.groupWhile (\a b -> abs (a.measureStart - b.measureStart) < tolerance) strikes
                |> List.map (\( first, rest ) -> first :: rest)
                |> List.reverse
    in
    case measures of
        lastStrikes :: [ held ] :: _ ->
            fillsMeasure held && List.length lastStrikes > 1 && not (List.any fillsMeasure lastStrikes)

        _ ->
            False


{-| Whether a strike starts on the downbeat and lasts the whole measure.
-}
fillsMeasure : Strike -> Bool
fillsMeasure strike =
    abs (strike.start - strike.measureStart) < tolerance && strike.length >= measureLengthOf strike.timeSignature - tolerance


measureLengthOf : TimeSignature -> Float
measureLengthOf timeSignature =
    toFloat timeSignature.beats / toFloat timeSignature.beatType


marksDynamicIn : Span -> List Step -> Bool
marksDynamicIn measure steps =
    List.any (\step -> step.marksDynamic && step.measureStart >= measure.start - tolerance) steps


{-| Whether a strike falls after the downbeat, lasts up to the end of the measure, and is no longer than a beat.
-}
runsOn : Span -> Strike -> Bool
runsOn measure strike =
    (strike.start > measure.start + tolerance)
        && (strike.end >= measure.start + measure.length - tolerance)
        && (strike.length <= beatOf strike.timeSignature + tolerance)


{-| The hand's first strike in the steps, if it falls on their first downbeat.
-}
firstStrikeOn : Hand -> List Step -> Maybe Strike
firstStrikeOn hand following =
    case firstStrikesOf 1 hand following of
        first :: _ ->
            if abs (first.start - first.measureStart) < tolerance then
                Just first

            else
                Nothing

        [] ->
            Nothing


{-| Whether the melody moves by step from the last strike to the next, in the same direction as it moved from the one before.
-}
runsByStep : Hand -> Maybe Strike -> Strike -> Maybe Strike -> Bool
runsByStep hand before last next =
    case ( Maybe.andThen (melodyNoteOf hand) before, melodyNoteOf hand last, Maybe.andThen (melodyNoteOf hand) next ) of
        ( Just from, Just at, Just to ) ->
            let
                arriving =
                    at - from

                leaving =
                    to - at
            in
            (abs leaving >= 1) && (abs leaving <= 2) && (arriving * leaving > 0)

        _ ->
            False


{-| The note of a strike that carries the melody: the highest for the right hand and the lowest for the left.
-}
melodyNoteOf : Hand -> Strike -> Maybe Int
melodyNoteOf hand strike =
    case hand of
        RightHand ->
            List.maximum strike.midis

        LeftHand ->
            List.minimum strike.midis


isTonic : Maybe Key -> Hand -> Strike -> Bool
isTonic key hand strike =
    Maybe.map2 (\given midi -> modBy 12 midi == Key.pitchClassOf given.tonic) key (melodyNoteOf hand strike)
        |> Maybe.withDefault False


{-| A note or chord the hand strikes, with where it starts and ends in whole notes, its length, and the measure it falls in.
A chord lasts as long as its longest note.
-}
type alias Strike =
    { start : Float
    , end : Float
    , length : Float
    , measureStart : Float
    , timeSignature : TimeSignature
    , midis : List Int
    }


strikesOf : Hand -> List Step -> List Strike
strikesOf hand steps =
    List.filterMap (strikeAt hand) steps


{-| The hand's first strikes, up to the given number, found without going through the later steps.
-}
firstStrikesOf : Int -> Hand -> List Step -> List Strike
firstStrikesOf count hand steps =
    case steps of
        step :: later ->
            if count <= 0 then
                []

            else
                case strikeAt hand step of
                    Just strike ->
                        strike :: firstStrikesOf (count - 1) hand later

                    Nothing ->
                        firstStrikesOf count hand later

        [] ->
            []


strikeAt : Hand -> Step -> Maybe Strike
strikeAt hand step =
    let
        struck =
            List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes
    in
    List.map .durationWholeNotes struck
        |> List.maximum
        |> Maybe.map (\length -> { start = step.timestamp, end = step.timestamp + length, length = length, measureStart = step.measureStart, timeSignature = step.timeSignature, midis = List.map .midi struck })


{-| Strikes that sound one after another without a break: where the first starts, where the sound ends, and the last strike.
-}
type alias Run =
    { start : Float
    , end : Float
    , last : Strike
    }


lastRun : List Strike -> Maybe Run
lastRun strikes =
    List.foldl
        (\strike run ->
            case run of
                Just current ->
                    if strike.start <= current.end + tolerance then
                        Just { current | end = max current.end strike.end, last = strike }

                    else
                        Just { start = strike.start, end = strike.end, last = strike }

                Nothing ->
                    Just { start = strike.start, end = strike.end, last = strike }
        )
        Nothing
        strikes


type alias Span =
    { start : Float
    , length : Float
    }


{-| The first measure that is not a pickup: the second measure of the steps when they begin with a pickup, and otherwise the first.
-}
firstFullMeasure : Bool -> List Step -> Maybe Span
firstFullMeasure hasPickup steps =
    let
        measures =
            List.Extra.uniqueBy .measureStart steps
    in
    (if hasPickup then
        List.drop 1 measures

     else
        measures
    )
        |> List.head
        |> Maybe.map spanOf


lastMeasure : List Step -> Maybe Span
lastMeasure steps =
    List.Extra.last steps |> Maybe.map spanOf


spanOf : Step -> Span
spanOf step =
    { start = step.measureStart, length = toFloat step.timeSignature.beats / toFloat step.timeSignature.beatType }


{-| The length of a beat in whole notes: a dotted quarter in compound meters such as 6/8, and otherwise the note value the time signature counts.
-}
beatOf : TimeSignature -> Float
beatOf timeSignature =
    if timeSignature.beats > 3 && modBy 3 timeSignature.beats == 0 && timeSignature.beatType >= 8 then
        3 / toFloat timeSignature.beatType

    else
        1 / toFloat timeSignature.beatType


isOffBeat : Strike -> Bool
isOffBeat strike =
    let
        beats =
            (strike.start - strike.measureStart) / beatOf strike.timeSignature
    in
    abs (beats - toFloat (round beats)) > tolerance


tolerance : Float
tolerance =
    1.0e-6
