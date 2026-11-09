module SightReading.PhraseEdges exposing (endsMidRun, endsOnPickup, leadingRest, startsOnTail)

{-| Tells whether a hand's part of an excerpt starts and ends where a phrase does:
not after a long rest, not on the last note of the phrase before, not on the notes leading into the next phrase, and not in the middle of a run.
The steps are in time order, and a hand's notes count from where they are struck, with any notes tied to them.
-}

import List.Extra
import Score.Hand exposing (Hand)
import Score.Measure exposing (TimeSignature)
import Score.Step exposing (Step)


{-| How long, as a share of a measure, the hand sounds nothing from the start of the first full measure; 0 when it starts in a pickup measure, and 1 when it plays nothing.
-}
leadingRest : Bool -> Hand -> List Step -> Float
leadingRest hasPickup hand steps =
    case ( firstFullMeasure hasPickup steps, List.head (strikesOf hand steps) ) of
        ( Just measure, Just first ) ->
            max 0 ((first.start - measure.start) / measure.length)

        _ ->
            1


{-| Whether the hand opens with a single note struck on the first downbeat and then falls silent, as when an excerpt begins with the end of the phrase before:
the silence lasts a beat or more, or the next note falls off the beat, or a short first note is followed by a longer one.
-}
startsOnTail : Bool -> Hand -> List Step -> Bool
startsOnTail hasPickup hand steps =
    case ( firstFullMeasure hasPickup steps, strikesOf hand steps ) of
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
            leadsOn measure last
                && ((run.start - measure.start >= measure.length / 2 - tolerance) || List.any (\before -> before.length > last.length + tolerance) (List.take 1 earlier))

        _ ->
            False


{-| Whether a strike falls in the second half of the measure, lasts up to its end, and is no longer than a beat.
-}
leadsOn : Span -> Strike -> Bool
leadsOn measure strike =
    (strike.start - measure.start >= measure.length / 2 - tolerance)
        && (strike.end >= measure.start + measure.length - tolerance)
        && (strike.length <= beatOf strike.timeSignature + tolerance)


{-| Whether the hand stops in the middle of a run: its last two notes are each shorter than a beat, follow each other without a break, and the last lasts up to the end of the excerpt.
-}
endsMidRun : Hand -> List Step -> Bool
endsMidRun hand steps =
    case ( lastMeasure steps, List.reverse (strikesOf hand steps) ) of
        ( Just measure, last :: before :: _ ) ->
            (last.length < beatOf last.timeSignature - tolerance)
                && (before.length < beatOf before.timeSignature - tolerance)
                && (before.end >= last.start - tolerance)
                && (last.end >= measure.start + measure.length - tolerance)

        _ ->
            False


{-| A note or chord the hand strikes, with where it starts and ends in whole notes, its length, and the measure it falls in.
A chord lasts as long as its longest note.
-}
type alias Strike =
    { start : Float
    , end : Float
    , length : Float
    , measureStart : Float
    , timeSignature : TimeSignature
    }


strikesOf : Hand -> List Step -> List Strike
strikesOf hand steps =
    List.filterMap
        (\step ->
            List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes
                |> List.map .durationWholeNotes
                |> List.maximum
                |> Maybe.map (\length -> { start = step.timestamp, end = step.timestamp + length, length = length, measureStart = step.measureStart, timeSignature = step.timeSignature })
        )
        steps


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
