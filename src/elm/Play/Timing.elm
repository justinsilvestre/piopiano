module Play.Timing exposing (Plan, plan, planWithTolerance)

{-| The timing of a run in Play mode: a count-in of one measure of clicks, then every step at a steady tempo.
Times are in seconds from the playback origin, the moment the count-in starts.
-}

import Play.Engine as Engine
import Score.Hand as Hand
import Score.Measure exposing (TimeSignature)
import Score.Schedule as Schedule exposing (Click, Options, ScheduledStep)
import Score.Step exposing (Step)


{-| Everything needed to start a run.
`dueTimes` holds the time each step is due, in the order of the steps.
`accompaniment` is the schedule to send for playback: every step, carrying only the notes of the hands the user is not playing,
then a silent step with an index no step has, when the last step's match window closes.
`pieceClicks` are the metronome clicks during the piece, for when the metronome is on.
-}
type alias Plan =
    { countInSeconds : Float
    , countInClicks : List Click
    , pieceClicks : List Click
    , dueTimes : List Float
    , accompaniment : List ScheduledStep
    , config : Engine.Config
    }


{-| Plans a run of the given steps, which the user plays with `options.hands`.
The count-in lasts one measure of the given time signature, at the first step's tempo.
-}
plan : TimeSignature -> Options -> List Step -> Plan
plan =
    planWithTolerance 0.25


{-| Plans a run as `plan` does, counting a correct note as in time within the given fraction of a beat.
-}
planWithTolerance : Float -> TimeSignature -> Options -> List Step -> Plan
planWithTolerance toleranceBeats timeSignature options steps =
    let
        countIn =
            countInSeconds timeSignature options steps

        scheduled =
            accompanimentFor options steps |> List.map (\step -> { step | atSeconds = step.atSeconds + countIn })

        engineConfig =
            config toleranceBeats options steps
    in
    { countInSeconds = countIn
    , countInClicks = countInClicks timeSignature options steps
    , pieceClicks = Schedule.clicks options steps |> List.map (\click -> { click | atSeconds = click.atSeconds + countIn })
    , dueTimes = List.map .atSeconds scheduled
    , accompaniment = scheduled ++ closingStep engineConfig.matchWindow scheduled
    , config = engineConfig
    }


{-| A silent step once the last step's match window has closed, so that playback lasts until then.
Its index belongs to no step of the run.
-}
closingStep : Float -> List ScheduledStep -> List ScheduledStep
closingStep matchWindow scheduled =
    case List.reverse scheduled of
        last :: _ ->
            [ { index = last.index + 1, atSeconds = last.atSeconds + matchWindow, notes = [] } ]

        [] ->
            []


countInSeconds : TimeSignature -> Options -> List Step -> Float
countInSeconds timeSignature options steps =
    case steps of
        first :: _ ->
            Schedule.secondsFor options first (measureLength timeSignature)

        [] ->
            0


{-| One click on each beat of the count-in measure, the first accented. Compound meters such as 6/8 count dotted beats.
-}
countInClicks : TimeSignature -> Options -> List Step -> List Click
countInClicks timeSignature options steps =
    case steps of
        first :: _ ->
            let
                beats =
                    max 1 (round (measureLength timeSignature / first.beatLength))

                beatSeconds =
                    Schedule.secondsFor options first first.beatLength
            in
            List.range 0 (beats - 1)
                |> List.map (\beat -> { atSeconds = toFloat beat * beatSeconds, accented = beat == 0 })

        [] ->
            []


{-| Lets a key belong to a step when it is struck within half a beat of the step's due time,
and counts it as in time within the given fraction of a beat, at the first step's tempo.
-}
config : Float -> Options -> List Step -> Engine.Config
config toleranceBeats options steps =
    let
        beatSeconds =
            case steps of
                first :: _ ->
                    Schedule.secondsFor options first first.beatLength

                [] ->
                    0
    in
    { hands = options.hands, matchWindow = beatSeconds / 2, timingTolerance = beatSeconds * toleranceBeats }


measureLength : TimeSignature -> Float
measureLength timeSignature =
    toFloat timeSignature.beats / toFloat (max 1 timeSignature.beatType)


{-| Every step, carrying only the notes of the hands the user is not playing, so that the bridge still reports each step.
-}
accompanimentFor : Options -> List Step -> List ScheduledStep
accompanimentFor options steps =
    case Hand.other options.hands of
        Just otherHands ->
            Schedule.build { options | hands = otherHands } steps

        Nothing ->
            Schedule.build options steps |> List.map (\step -> { step | notes = [] })
