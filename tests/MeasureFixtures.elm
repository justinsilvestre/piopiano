module MeasureFixtures exposing (Bar, Struck, asPickup, bar, chords, measuresOf, stepsOf, transposed, withBarline, withEnding, withFifths, withRepeatEnd, withRepeatStart, withTime)

{-| Builds pieces for tests, in 4/4 unless a measure says otherwise, from written measures, each a list of notes struck on quarter-note beats.
-}

import Fixtures
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.KeySignature as KeySignature
import Score.Measure exposing (Barline(..), Measure)
import Score.Step exposing (Step)


type alias Bar =
    { measure : Measure
    , notes : List Struck
    }


{-| Notes struck together on a beat from 0 to 3 and held for some beats.
-}
type alias Struck =
    { beat : Int
    , beats : Int
    , hand : Hand
    , midis : List Int
    }


{-| A measure of quarter notes in the right hand: each pair is a beat and the notes struck on it.
-}
bar : List ( Int, List Int ) -> Bar
bar notes =
    measureOf (List.map (\( beat, midis ) -> { beat = beat, beats = 1, hand = RightHand, midis = midis }) notes)


{-| A measure of chords: each gives the beat, how many beats it is held, the right hand's notes, and the left hand's.
-}
chords : List ( ( Int, Int ), List Int, List Int ) -> Bar
chords given =
    given
        |> List.concatMap
            (\( ( beat, beats ), right, left ) ->
                [ { beat = beat, beats = beats, hand = RightHand, midis = right }, { beat = beat, beats = beats, hand = LeftHand, midis = left } ]
            )
        |> measureOf


measureOf : List Struck -> Bar
measureOf notes =
    { measure =
        { index = 0
        , number = 0
        , start = 0
        , length = 1
        , timeSignature = { beats = 4, beatType = 4 }
        , keySignature = KeySignature.none
        , barline = Single
        , startsRepeat = False
        , endsRepeat = False
        , ending = Nothing
        }
    , notes = notes
    }


withBarline : Barline -> Bar -> Bar
withBarline barline given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | barline = barline } }


withFifths : Int -> Bar -> Bar
withFifths fifths given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | keySignature = { fifths = fifths, mode = Nothing } } }


{-| Gives a measure another time signature and the full length it implies.
-}
withTime : Int -> Int -> Bar -> Bar
withTime beats beatType given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | timeSignature = { beats = beats, beatType = beatType }, length = toFloat beats / toFloat beatType } }


{-| Shortens a measure to the given number of quarter-note beats, as a pickup is.
-}
asPickup : Int -> Bar -> Bar
asPickup beats given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | length = toFloat beats / 4 } }


withRepeatStart : Bar -> Bar
withRepeatStart given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | startsRepeat = True } }


withRepeatEnd : Bar -> Bar
withRepeatEnd given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | endsRepeat = True } }


{-| Places a measure inside the ending with the given number.
-}
withEnding : Int -> Bar -> Bar
withEnding number given =
    let
        measure =
            given.measure
    in
    { given | measure = { measure | ending = Just number } }


transposed : Int -> Bar -> Bar
transposed shift given =
    { given | notes = List.map (\struck -> { struck | midis = List.map ((+) shift) struck.midis }) given.notes }


{-| The measures numbered in order, each starting where the one before it ends.
-}
measuresOf : List Bar -> List Measure
measuresOf bars =
    let
        starts =
            List.Extra.scanl (\given start -> start + given.measure.length) 0 bars
    in
    List.map3 (\index start given -> placed index start given.measure) (List.range 0 (List.length bars - 1)) starts bars


placed : Int -> Float -> Measure -> Measure
placed index start measure =
    { measure | index = index, number = index + 1, start = start }


stepsOf : List Bar -> List Step
stepsOf bars =
    List.map2 (\measure given -> stepsInMeasure measure given.notes) (measuresOf bars) bars
        |> List.concat
        |> List.indexedMap (\position step -> { step | index = position })


{-| One step for each beat on which notes are struck, holding the notes of both hands.
-}
stepsInMeasure : Measure -> List Struck -> List Step
stepsInMeasure measure notes =
    notes
        |> List.map .beat
        |> List.sort
        |> List.Extra.unique
        |> List.map (\beat -> stepAt measure beat (List.filter (\struck -> struck.beat == beat) notes))


stepAt : Measure -> Int -> List Struck -> Step
stepAt measure beat struck =
    let
        plain =
            Fixtures.step 0
                (measure.start + toFloat beat / 4)
                (List.concatMap (\each -> List.map (Fixtures.lasting (toFloat each.beats / 4) each.hand) each.midis) struck)
    in
    { plain
        | measureIndex = measure.index
        , measureNumber = measure.number
        , measureStart = measure.start
        , keySignature = measure.keySignature
        , timeSignature = measure.timeSignature
    }
