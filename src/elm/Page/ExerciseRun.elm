module Page.ExerciseRun exposing (Done, Phase(..), Run, again, begin, built, finish, focusPatternId, fresh, heardWhileLooking, isLookOver, loaded, lookSecondsLeft, past, reach, stored, strike, withOrigin)

{-| One exercise on the exercise screen, from building its excerpt to its result:
the excerpt is built and shown, looked over, played once at a steady tempo, and scored.
-}

import Page.PiecePlay as PiecePlay
import Play.Engine as Engine
import Practice.Engine exposing (Timing)
import Score.Hand exposing (Hands(..))
import Score.Step exposing (Step)
import Session exposing (Session)
import SightReading.Exercise exposing (Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..), PatternResult)
import SightReading.Level as Level
import SightReading.Outcome as Outcome
import SightReading.Pattern as Pattern
import SightReading.Select as Select exposing (Role, Slot)
import SightReading.Standing as Standing exposing (Standing(..))
import Time


{-| `exercise` has no MusicXML until its excerpt is built. `role` is the exercise's part in a set, and `Nothing` for one read again.
`isRecorded` says whether the exercise is already stored. `steps` are the excerpt's own steps once it is shown.
-}
type alias Run =
    { exercise : Exercise
    , role : Maybe Role
    , kind : Kind
    , isRecorded : Bool
    , steps : List Step
    , phase : Phase
    }


{-| `Building` waits for the excerpt and `Rendering` for the notation. `Introducing` shows a new pattern's card.
`Looking` counts down from the time it began, and holds the last note the user struck meanwhile, if any. `Reviewing` shows the result of an earlier attempt.
-}
type Phase
    = Building
    | Rendering
    | Introducing String
    | Looking Time.Posix (Maybe Int)
    | Playing PiecePlay.Run Int
    | Finished Done
    | Reviewing ExerciseAttempt


{-| A completed run, its scores, and its outcome per pattern. `play` keeps the marks of the notation.
-}
type alias Done =
    { play : PiecePlay.Run
    , summary : Engine.Summary
    , patternResults : List PatternResult
    }


{-| A newly chosen exercise with the given id, whose excerpt is still to be built.
-}
fresh : Time.Posix -> Kind -> String -> Slot -> Run
fresh now kind id slot =
    { exercise =
        { id = id
        , pieceId = slot.source.pieceId
        , firstMeasure = slot.firstMeasure
        , lastMeasure = slot.lastMeasure
        , adaptations = slot.adaptations
        , level = slot.level
        , patternIds = slot.patternIds
        , tempoBpm = slot.tempoBpm
        , musicXml = ""
        , createdAt = now
        }
    , role = Just slot.role
    , kind = kind
    , isRecorded = False
    , steps = []
    , phase = Building
    }


{-| A stored exercise to read again.
-}
stored : Exercise -> Run
stored exercise =
    { exercise = exercise, role = Nothing, kind = Repeat, isRecorded = True, steps = [], phase = Rendering }


{-| The result of an earlier attempt at a stored exercise.
-}
past : Exercise -> ExerciseAttempt -> Run
past exercise attempt =
    { exercise = exercise, role = Nothing, kind = attempt.kind, isRecorded = True, steps = [], phase = Reviewing attempt }


{-| The same exercise read again, with the notation already shown, starting at the look phase.
-}
again : Time.Posix -> Exercise -> Run -> Run
again now exercise run =
    if List.isEmpty run.steps then
        stored exercise

    else
        { exercise = exercise, role = Nothing, kind = Repeat, isRecorded = True, steps = run.steps, phase = Looking now Nothing }


built : String -> Run -> Run
built musicXml run =
    let
        exercise =
            run.exercise
    in
    { run | exercise = { exercise | musicXml = musicXml }, phase = Rendering }


{-| Takes the steps of the shown excerpt, works out the patterns it contains, and goes on to the look phase,
first showing the card of a pattern the user has not met yet.
-}
loaded : Session -> List Step -> Run -> Run
loaded session steps run =
    let
        exercise =
            run.exercise

        withSteps =
            { run | steps = steps, exercise = { exercise | patternIds = Pattern.keepingExpectedKey exercise.patternIds (Pattern.present steps) } }
    in
    case ( run.phase, introducedPatternId session run ) of
        ( Rendering, Just patternId ) ->
            { withSteps | phase = Introducing patternId }

        ( Rendering, Nothing ) ->
            { withSteps | phase = Looking session.now Nothing }

        _ ->
            withSteps


introducedPatternId : Session -> Run -> Maybe String
introducedPatternId session run =
    case run.role of
        Just (Select.Stretch patternId) ->
            if Standing.standing patternId session.data.exercises session.data.exerciseAttempts == ComingUp then
                Just patternId

            else
                Nothing

        _ ->
            Nothing


focusPatternId : Run -> Maybe String
focusPatternId run =
    run.role |> Maybe.andThen Select.rolePatternId


lookSecondsLeft : Session -> Time.Posix -> Int
lookSecondsLeft session startedAt =
    (Level.bounds (lookLevel session)).lookTimeSeconds - (Time.posixToMillis session.now - Time.posixToMillis startedAt) // 1000


isLookOver : Session -> Time.Posix -> Bool
isLookOver session startedAt =
    lookSecondsLeft session startedAt <= 0


lookLevel : Session -> Int
lookLevel session =
    session.data.sightReading |> Maybe.map .level |> Maybe.withDefault Level.first



-- PLAYING


{-| Starts playing the excerpt at the exercise's tempo, after a count-in.
The user plays every note of the excerpt with no accompaniment, since a one-hand excerpt already holds only the hand to read.
-}
begin : Session -> Run -> ( Run, Cmd msg )
begin session run =
    let
        setup =
            { hands = Both
            , tempoPercent = tempoPercentFor run
            , metronome = False
            , output = session.data.settings.soundOutput
            , now = session.now
            }
    in
    case PiecePlay.startWithTolerance (Level.bounds run.exercise.level).timingToleranceBeats setup run.steps of
        Just ( play, cmd ) ->
            ( { run | phase = Playing play 0 }, cmd )

        Nothing ->
            ( run, Cmd.none )


{-| The exercise's tempo as a share of the tempo the excerpt is written in.
-}
tempoPercentFor : Run -> Int
tempoPercentFor run =
    case run.steps of
        first :: _ ->
            round (toFloat run.exercise.tempoBpm * 100 / max 1 first.bpm)

        [] ->
            100


withOrigin : Float -> Run -> Run
withOrigin originMs =
    mapPlay (\play cursor -> Playing (PiecePlay.withOrigin originMs play) cursor)


reach : Int -> Run -> Run
reach index =
    mapPlay
        (\play cursor ->
            let
                reached =
                    PiecePlay.reach index play
            in
            Playing reached (PiecePlay.cursorIndex reached |> Maybe.withDefault cursor)
        )


{-| Marks a key struck while playing, or remembers it while the user looks the excerpt over.
-}
strike : Timing -> Int -> Run -> Run
strike timing midi run =
    case run.phase of
        Looking startedAt _ ->
            { run | phase = Looking startedAt (Just midi) }

        _ ->
            mapPlay (\play cursor -> Playing (PiecePlay.strike timing midi play) cursor) run


{-| The last note struck while the user looks the excerpt over, which shows that their instrument is heard.
-}
heardWhileLooking : Run -> Maybe Int
heardWhileLooking run =
    case run.phase of
        Looking _ heard ->
            heard

        _ ->
            Nothing


mapPlay : (PiecePlay.Run -> Int -> Phase) -> Run -> Run
mapPlay change run =
    case run.phase of
        Playing play cursor ->
            { run | phase = change play cursor }

        _ ->
            run


{-| Scores a run that has reached its end, and gives the attempt to record.
-}
finish : Time.Posix -> Run -> Maybe ( Run, String -> ExerciseAttempt )
finish now run =
    case run.phase of
        Playing play _ ->
            let
                summary =
                    PiecePlay.finish play

                done =
                    { play = PiecePlay.closed play, summary = summary, patternResults = Outcome.patternResults run.steps run.exercise.patternIds summary.perNote }
            in
            Just ( { run | phase = Finished done }, attemptFor now run done )

        _ ->
            Nothing


attemptFor : Time.Posix -> Run -> Done -> String -> ExerciseAttempt
attemptFor now run done id =
    { id = id
    , exerciseId = run.exercise.id
    , kind = run.kind
    , notes = done.summary.notes
    , timing = done.summary.timing
    , flow = done.summary.flow
    , patternResults = done.patternResults
    , tempoBpm = run.exercise.tempoBpm
    , startedAt = PiecePlay.startedAt done.play
    , durationMs = Time.posixToMillis now - Time.posixToMillis (PiecePlay.startedAt done.play)
    }
