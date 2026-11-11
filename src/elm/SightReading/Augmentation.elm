module SightReading.Augmentation exposing (steps, timeSignature)

{-| Rhythmic augmentation: every note value doubled, and the meter rewritten so that the barlines still fall in the same places.
Only meters whose doubled measure is a common meter of its own are augmented: 2/4 becomes 4/4, and 3/8 becomes 3/4.
-}

import Score.Measure as Measure exposing (TimeSignature)
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Rest, Step)


{-| The meter that a measure of the given meter becomes once its note values are doubled, if it is augmented at all.
-}
timeSignature : TimeSignature -> Maybe TimeSignature
timeSignature given =
    if Measure.isSameTimeSignature given { beats = 2, beatType = 4 } then
        Just { beats = 4, beatType = 4 }

    else if Measure.isSameTimeSignature given { beats = 3, beatType = 8 } then
        Just { beats = 3, beatType = 4 }

    else
        Nothing


{-| The steps of an excerpt with every note value doubled, or nothing when a step is in a meter that is not augmented
or a note or rest has a value with no written double, as a whole note has.
A rest that fills its measure keeps its value, since it is written the same in any meter.
-}
steps : List Step -> Maybe (List Step)
steps given =
    List.foldr (\each done -> Maybe.map2 (::) (step each) done) (Just []) given


step : Step -> Maybe Step
step given =
    Maybe.map3
        (\time notes rests ->
            { given
                | timestamp = 2 * given.timestamp
                , measureStart = 2 * given.measureStart
                , timeSignature = time
                , beatLength = 1 / toFloat time.beatType
                , notes = notes
                , rests = rests
            }
        )
        (timeSignature given.timeSignature)
        (all note given.notes)
        (all rest given.rests)


note : Note -> Maybe Note
note given =
    doubled given.value |> Maybe.map (\value -> { given | value = value, durationWholeNotes = 2 * given.durationWholeNotes })


rest : Rest -> Maybe Rest
rest given =
    if given.wholeMeasure then
        Just { given | durationWholeNotes = 2 * given.durationWholeNotes }

    else
        doubled given.value |> Maybe.map (\value -> { given | value = value, durationWholeNotes = 2 * given.durationWholeNotes })


doubled : NoteValue -> Maybe NoteValue
doubled value =
    case value of
        Half ->
            Just Whole

        Quarter ->
            Just Half

        Eighth ->
            Just Quarter

        Sixteenth ->
            Just Eighth

        ThirtySecond ->
            Just Sixteenth

        _ ->
            Nothing


all : (a -> Maybe b) -> List a -> Maybe (List b)
all convert items =
    List.foldr (\item done -> Maybe.map2 (::) (convert item) done) (Just []) items
