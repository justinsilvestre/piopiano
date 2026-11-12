module Page.PiecePlay exposing (EarlierMarks, Run, Setup, clicks, closed, countingIn, cursorIndex, earlierMarks, finish, marks, reach, start, startWithTolerance, startedAt, strike, withOrigin)

{-| A run in Play mode: the count-in, the cursor moving on at a steady tempo, and the scoring of what the user plays.
Times from the bridges are converted here to seconds from the playback origin, the moment the count-in starts.
-}

import Array exposing (Array)
import Bridge.Outgoing as Outgoing
import List.Extra
import Play.Engine as Engine exposing (Engine)
import Play.Timing as Timing
import Practice.Engine exposing (Timing(..))
import Score.Hand exposing (Hands)
import Score.Measure exposing (TimeSignature)
import Score.Schedule exposing (Click)
import Score.Step exposing (Step)
import Settings exposing (SoundOutput)
import Time


type Run
    = Run State


{-| `position` is the position among the steps of the step the cursor last reached, or `Nothing` during the count-in.
`originMs` is the wall-clock time of the playback origin in milliseconds, once the bridge has reported it.
`countInClicks` and `pieceClicks` are the clicks before and during the piece, kept so the metronome can be turned on or off during the run.
-}
type alias State =
    { engine : Engine
    , startedAt : Time.Posix
    , originMs : Maybe Float
    , steps : Array Step
    , dueTimes : Array Float
    , position : Maybe Int
    , countInClicks : List Click
    , pieceClicks : List Click
    }


type alias Setup =
    { hands : Hands
    , tempoPercent : Int
    , metronome : Bool
    , output : SoundOutput
    , now : Time.Posix
    }


{-| The marks of a step the cursor has left behind.
-}
type alias EarlierMarks =
    { index : Int
    , marks : Engine.Marks
    }


{-| Starts a run of the given steps and the playback that drives it, or gives `Nothing` when there is nothing to play.
The count-in lasts one measure of the first step's time signature.
-}
start : Setup -> List Step -> Maybe ( Run, Cmd msg )
start =
    startWithTolerance 0.25


{-| Starts a run as `start` does, counting a correct note as in time within the given fraction of a beat.
-}
startWithTolerance : Float -> Setup -> List Step -> Maybe ( Run, Cmd msg )
startWithTolerance toleranceBeats setup steps =
    let
        plan =
            Timing.planWithTolerance toleranceBeats (timeSignatureAt steps) { hands = setup.hands, tempoPercent = setup.tempoPercent } steps

        engine =
            Engine.start plan.config (List.map2 Tuple.pair steps plan.dueTimes)
    in
    if Engine.isFinished engine || List.isEmpty steps then
        Nothing

    else
        let
            run =
                Run { engine = engine, startedAt = setup.now, originMs = Nothing, steps = Array.fromList steps, dueTimes = Array.fromList plan.dueTimes, position = Nothing, countInClicks = plan.countInClicks, pieceClicks = plan.pieceClicks }
        in
        Just
            ( run
            , Outgoing.startPlayback setup.output False plan.accompaniment (clicks setup.metronome run)
            )


{-| The run's metronome clicks: the count-in, followed by a click on every beat of the piece when the metronome is on.
-}
clicks : Bool -> Run -> List Click
clicks metronome (Run state) =
    if metronome then
        state.countInClicks ++ state.pieceClicks

    else
        state.countInClicks


timeSignatureAt : List Step -> TimeSignature
timeSignatureAt steps =
    List.head steps
        |> Maybe.map .timeSignature
        |> Maybe.withDefault { beats = 4, beatType = 4 }


withOrigin : Float -> Run -> Run
withOrigin originMs (Run state) =
    Run { state | originMs = Just originMs }


{-| Records that the cursor has reached the step with the given index. An index that belongs to no step of the run changes nothing.
-}
reach : Int -> Run -> Run
reach stepIndex (Run state) =
    case List.Extra.findIndex (\step -> step.index == stepIndex) (Array.toList state.steps) of
        Just position ->
            Run { state | engine = Tuple.first (Engine.passed position state.engine), position = Just position }

        Nothing ->
            Run state


{-| Records a key struck on the instrument or on the screen.
A key struck on the screen has no precise time, so it is taken as struck when the step the cursor is at was due.
-}
strike : Timing -> Int -> Run -> Run
strike timing midi (Run state) =
    case secondsFor timing state of
        Just seconds ->
            Run { state | engine = Tuple.first (Engine.noteOn seconds midi state.engine) }

        Nothing ->
            Run state


secondsFor : Timing -> State -> Maybe Float
secondsFor timing state =
    case timing of
        Timed at ->
            state.originMs |> Maybe.map (\origin -> (toFloat (Time.posixToMillis at) - origin) / 1000)

        Untimed ->
            state.position |> Maybe.andThen (\position -> Array.get position state.dueTimes)


finish : Run -> Engine.Summary
finish (Run state) =
    Engine.finish (Tuple.first (Engine.passed (Array.length state.steps) state.engine))


{-| The run with every step's window closed, so that the notes of the steps reached last that were never struck show as missed.
-}
closed : Run -> Run
closed (Run state) =
    Run { state | engine = Tuple.first (Engine.passed (Array.length state.steps) state.engine) }


startedAt : Run -> Time.Posix
startedAt (Run state) =
    state.startedAt


{-| The index of the step the cursor last reached, or `Nothing` during the count-in.
-}
cursorIndex : Run -> Maybe Int
cursorIndex (Run state) =
    state.position |> Maybe.andThen (\position -> Array.get position state.steps) |> Maybe.map .index


countingIn : Run -> Bool
countingIn (Run state) =
    state.position == Nothing


{-| The marks of the step the cursor is at.
-}
marks : Run -> Engine.Marks
marks (Run state) =
    case state.position of
        Just position ->
            Engine.marks position state.engine

        Nothing ->
            { correct = [], wrong = [], missed = [] }


{-| The marks of the steps the cursor has passed.
-}
earlierMarks : Run -> List EarlierMarks
earlierMarks (Run state) =
    case state.position of
        Just position ->
            Array.toList state.steps
                |> List.take position
                |> List.indexedMap (\earlier step -> { index = step.index, marks = Engine.marks earlier state.engine })

        Nothing ->
            []
