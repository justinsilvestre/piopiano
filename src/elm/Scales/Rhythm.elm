module Scales.Rhythm exposing (Beam(..), Event(..), Value, divisionsPerQuarter, measureLength, measures, notesOf)

{-| Lays a hand's steps out in measures of even eighth notes, beamed in fours,
with the last note held to the next beat and rests to the end of its measure.
Durations count eighth notes.
-}

import List.Extra
import Scales.Pitches exposing (Pitch)


{-| `name` is the note type MusicXML prints, such as "eighth".
-}
type alias Value =
    { duration : Int
    , name : String
    , dotted : Bool
    }


type Beam
    = Begin
    | Continue
    | End


type Event
    = Struck (List Pitch) Value (Maybe Beam)
    | Rest Value


{-| How many durations make a quarter note, as MusicXML's `divisions` states it.
-}
divisionsPerQuarter : Int
divisionsPerQuarter =
    2


measureLength : { beats : Int, beatType : Int } -> Int
measureLength time =
    time.beats * 8 // time.beatType


measures : { beats : Int, beatType : Int } -> List (List Pitch) -> List (List Event)
measures time steps =
    let
        length =
            measureLength time

        chunks =
            List.Extra.greedyGroupsOf length steps

        lastIndex =
            List.length chunks - 1
    in
    List.indexedMap
        (\index chunk ->
            if index == lastIndex then
                lastMeasure time chunk

            else
                beamed chunk
        )
        chunks


notesOf : List Event -> List Pitch
notesOf =
    List.concatMap
        (\event ->
            case event of
                Struck notes _ _ ->
                    notes

                Rest _ ->
                    []
        )


{-| The last measure: its last note held to the next beat, then rests to the end of the measure.
-}
lastMeasure : { beats : Int, beatType : Int } -> List (List Pitch) -> List Event
lastMeasure time chunk =
    case List.Extra.unconsLast chunk of
        Just ( last, before ) ->
            let
                beat =
                    8 // time.beatType

                lastPosition =
                    List.length chunk - 1

                held =
                    beat - modBy beat lastPosition
            in
            beamed before ++ Struck last (valueOf held) Nothing :: rests (lastPosition + held) (measureLength time)

        Nothing ->
            []


{-| Eighth notes from the start of a measure, each group of four beamed together.
-}
beamed : List (List Pitch) -> List Event
beamed steps =
    List.Extra.greedyGroupsOf 4 steps
        |> List.concatMap (\group -> List.map2 (\notes beam -> Struck notes (valueOf 1) beam) group (beamsFor (List.length group)))


beamsFor : Int -> List (Maybe Beam)
beamsFor count =
    if count < 2 then
        List.repeat count Nothing

    else
        Just Begin :: List.repeat (count - 2) (Just Continue) ++ [ Just End ]


{-| Rests from a position to the end of the measure, each as long as it can be while starting on a multiple of its own length.
-}
rests : Int -> Int -> List Event
rests position end =
    case List.filter (\length -> modBy length position == 0 && position + length <= end) [ 8, 4, 2, 1 ] of
        length :: _ ->
            Rest (valueOf length) :: rests (position + length) end

        [] ->
            []


valueOf : Int -> Value
valueOf duration =
    case duration of
        1 ->
            Value 1 "eighth" False

        2 ->
            Value 2 "quarter" False

        3 ->
            Value 3 "quarter" True

        4 ->
            Value 4 "half" False

        6 ->
            Value 6 "half" True

        _ ->
            Value duration "whole" False
