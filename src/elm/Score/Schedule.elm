module Score.Schedule exposing (Click, Options, ScheduledNote, ScheduledStep, build, clicks, encode, encodeClicks, secondsFor)

{-| Turns a run of steps into sounds at points in time, for the playback bridge.
Times are in seconds from the start of the run.
-}

import Json.Encode as Encode
import Score.Hand exposing (Hands)
import Score.Step as Step exposing (Step)


type alias Options =
    { hands : Hands
    , tempoPercent : Int
    }


type alias ScheduledStep =
    { index : Int
    , atSeconds : Float
    , notes : List ScheduledNote
    }


type alias ScheduledNote =
    { midi : Int
    , durationSeconds : Float
    }


{-| A metronome click.
-}
type alias Click =
    { atSeconds : Float
    , accented : Bool
    }


build : Options -> List Step -> List ScheduledStep
build options steps =
    let
        gaps =
            gapsBetween steps
    in
    List.map2 (scheduleStep options) steps (startTimes options steps gaps)


{-| One click on each beat that falls within the run, with the first beat of each measure accented.
-}
clicks : Options -> List Step -> List Click
clicks options steps =
    let
        gaps =
            gapsBetween steps
    in
    List.map3 (clicksWithin options) steps gaps (startTimes options steps gaps)
        |> List.concat


{-| The clicks on the beats from the start of a step up to, but not including, the next step.
-}
clicksWithin : Options -> Step -> Float -> Float -> List Click
clicksWithin options step gap atSeconds =
    let
        offset =
            step.timestamp - step.measureStart

        beatAt position =
            ceiling (position / step.beatLength - 1.0e-6)

        clickOn beat =
            { atSeconds = atSeconds + secondsFor options step (toFloat beat * step.beatLength - offset)
            , accented = beat == 0
            }
    in
    if step.beatLength <= 0 then
        []

    else
        List.range (beatAt offset) (beatAt (offset + gap) - 1) |> List.map clickOn


{-| The time at which each step begins, derived from the gaps that precede it.
-}
startTimes : Options -> List Step -> List Float -> List Float
startTimes options steps gaps =
    List.map2 (secondsFor options) steps gaps
        |> List.foldl (\gapSeconds ( time, acc ) -> ( time + gapSeconds, acc ++ [ time ] )) ( 0, [] )
        |> Tuple.second


{-| The length of each step in whole notes: the distance to the next step, or for the last
step the length of its longest note.
-}
gapsBetween : List Step -> List Float
gapsBetween steps =
    case steps of
        [] ->
            []

        step :: rest ->
            case rest of
                next :: _ ->
                    max 0 (next.timestamp - step.timestamp) :: gapsBetween rest

                [] ->
                    [ longestNote step ]


longestNote : Step -> Float
longestNote step =
    List.map .durationWholeNotes step.notes
        |> List.maximum
        |> Maybe.withDefault 0.25


scheduleStep : Options -> Step -> Float -> ScheduledStep
scheduleStep options step atSeconds =
    { index = step.index
    , atSeconds = atSeconds
    , notes =
        Step.notesFor options.hands step
            |> List.filter (not << .tiedFromPrevious)
            |> List.map (\note -> ScheduledNote note.midi (secondsFor options step note.durationWholeNotes))
    }


{-| Converts a duration in whole notes at a step's tempo to seconds, scaled by the tempo setting.
A tempo in beats per minute counts quarter notes, so one whole note lasts 240 / bpm seconds.
-}
secondsFor : Options -> Step -> Float -> Float
secondsFor options step wholeNotes =
    wholeNotes * 240 / safeBpm step.bpm * 100 / toFloat (max 1 options.tempoPercent)


safeBpm : Float -> Float
safeBpm bpm =
    if bpm > 0 then
        bpm

    else
        120


encode : List ScheduledStep -> Encode.Value
encode =
    Encode.list encodeStep


encodeStep : ScheduledStep -> Encode.Value
encodeStep step =
    Encode.object
        [ ( "index", Encode.int step.index )
        , ( "at", Encode.float step.atSeconds )
        , ( "notes", Encode.list encodeNote step.notes )
        ]


encodeNote : ScheduledNote -> Encode.Value
encodeNote note =
    Encode.object
        [ ( "midi", Encode.int note.midi )
        , ( "duration", Encode.float note.durationSeconds )
        ]


encodeClicks : List Click -> Encode.Value
encodeClicks =
    Encode.list
        (\click ->
            Encode.object
                [ ( "at", Encode.float click.atSeconds )
                , ( "accented", Encode.bool click.accented )
                ]
        )
