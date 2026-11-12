module Page.ScalesExercise exposing (Effect(..), Model, Msg(..), Verdict, forItems, init, onNoteOn, onPlaybackEnded, onPlaybackPosition, onPlaybackStarted, onTick, raisedAfterCheck, update)

{-| The scales exercise screen: plays the items of a request from memory one at a time, records each attempt, and judges a level check.
A practice sitting plays its one item as several runs in a row, and can add one more run after the last.
The steps of one item are in `Page.ScalesExerciseRun`, and the view is in `Page.ScalesExerciseView`.

`init` takes the seed `Main` owns, for choosing a level check's items, and returns the seed it leaves.
`Finished` asks `Main` to leave the screen for the scales home.

-}

import Bridge.Outgoing as Outgoing
import Page.ScalesExerciseRun as ScalesExerciseRun exposing (Run)
import Practice.Engine exposing (Timing)
import Random
import Scales exposing (Scales)
import Scales.Attempt exposing (Attempt)
import Scales.Check as Check
import Scales.Choice as Choice
import Scales.DailySet as DailySet
import Scales.Item exposing (Item)
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Scales.Requirements as Requirements
import Scales.Standing as Standing
import Score.Schedule exposing (ScheduledNote)
import Score.Step exposing (Step)
import Session exposing (Session)
import Time


{-| `position` is the number of the item or run being played within the request, out of `total`; a daily set counts the items already played today.
`checkAttempts` are the attempts of a level check so far, and `verdict` its result once every item is played.
-}
type alias Model =
    { request : Request
    , run : Maybe Run
    , upcoming : List Item
    , level : Int
    , position : Int
    , total : Int
    , notice : Maybe String
    , checkAttempts : List Attempt
    , verdict : Maybe Verdict
    }


{-| A level check's result: whether it passed, and the ids of the items that fell short.
-}
type alias Verdict =
    { passed : Bool
    , fellShort : List String
    }


type Msg
    = ScoreLoaded (List Step)
    | ScoreFailed
    | StartPressed
    | StopPressed
    | AgainPressed
    | OpenItemPressed String
    | NextPressed
    | OnceMorePressed
    | DonePressed


type Effect
    = RecordScaleAttempt (String -> Attempt)
    | SaveScales Scales
    | OpenItem String
    | Finished


init : Session -> Random.Seed -> Request -> ( Model, Cmd Msg, Random.Seed )
init session seed request =
    case session.data.scales of
        Just scales ->
            let
                ( items, leftSeed ) =
                    itemsFor session scales seed request
            in
            ( forItems request scales.level items |> countingDoneToday session scales, Cmd.none, leftSeed )

        Nothing ->
            ( forItems request 0 [], Cmd.none, seed )


itemsFor : Session -> Scales -> Random.Seed -> Request -> ( List Item, Random.Seed )
itemsFor session scales seed request =
    case request of
        DailySet ->
            ( DailySet.remaining session.zone session.now scales session.data.scaleAttempts, seed )

        LevelCheck ->
            Check.choose seed (Requirements.forLevel scales.level)

        PlayItem itemId ->
            ( Requirements.find itemId |> Maybe.map List.singleton |> Maybe.withDefault [], seed )

        Practice itemId ->
            ( Requirements.find itemId
                |> Maybe.map (List.repeat (Choice.runsFor session.zone itemId session.data.scaleAttempts))
                |> Maybe.withDefault []
            , seed
            )


{-| Plays the given items one after another at the given scales level.
-}
forItems : Request -> Int -> List Item -> Model
forItems request level items =
    let
        empty =
            { request = request, run = Nothing, upcoming = items, level = level, position = 0, total = List.length items, notice = Nothing, checkAttempts = [], verdict = Nothing }
    in
    startNext empty


{-| Counts the items of today's set already played, so that the position reads as part of the whole set.
-}
countingDoneToday : Session -> Scales -> Model -> Model
countingDoneToday session scales model =
    if model.request == DailySet then
        let
            done =
                List.length (DailySet.forToday session.zone session.now scales session.data.scaleAttempts) - model.total
        in
        { model | position = model.position + done, total = model.total + done }

    else
        model


startNext : Model -> Model
startNext model =
    case model.upcoming of
        item :: rest ->
            { model
                | run = Just (ScalesExerciseRun.fresh model.level (ScalesExerciseRun.attemptKind model.request) item)
                , upcoming = rest
                , position = model.position + 1
            }

        [] ->
            { model | run = Nothing }



-- UPDATE


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        ScoreLoaded steps ->
            ( mapRun (ScalesExerciseRun.loaded steps) model, Cmd.none, [] )

        ScoreFailed ->
            moveOn session { model | notice = Just ("Exercise " ++ String.fromInt model.position ++ " could not be prepared and was skipped.") }

        StartPressed ->
            case model.run of
                Just run ->
                    ScalesExerciseRun.begin session run |> (\( started, cmd ) -> ( { model | run = Just started }, cmd, [] ))

                Nothing ->
                    ( model, Cmd.none, [] )

        StopPressed ->
            ( mapRun ScalesExerciseRun.stop model, Outgoing.stopPlayback, [] )

        AgainPressed ->
            if model.request == LevelCheck then
                ( model, Cmd.none, [] )

            else
                ( mapRun ScalesExerciseRun.again model, Cmd.none, [] )

        OpenItemPressed itemId ->
            ( model, Outgoing.stopPlayback, [ OpenItem itemId ] )

        NextPressed ->
            moveOn session { model | notice = Nothing }

        OnceMorePressed ->
            ( onceMore model, Cmd.none, [] )

        DonePressed ->
            ( model, Outgoing.stopPlayback, [ Finished ] )


{-| Goes on to the next item, or else judges a level check, or else leaves the screen.
-}
moveOn : Session -> Model -> ( Model, Cmd Msg, List Effect )
moveOn session model =
    case ( model.upcoming, model.request, session.data.scales ) of
        ( _ :: _, _, _ ) ->
            ( startNext model, Cmd.none, [] )

        ( [], LevelCheck, Just scales ) ->
            let
                verdict =
                    Standing.checkVerdict model.checkAttempts
            in
            ( { model | run = Nothing, verdict = Just verdict }
            , Cmd.none
            , raisedAfterCheck session.now scales verdict |> Maybe.map (SaveScales >> List.singleton) |> Maybe.withDefault []
            )

        _ ->
            ( model, Cmd.none, [ Finished ] )


{-| Adds a run of the item just played to the end of a practice sitting, and starts it.
-}
onceMore : Model -> Model
onceMore model =
    case ( model.request, model.upcoming, model.run ) of
        ( Practice _, [], Just run ) ->
            startNext { model | upcoming = [ run.item ], total = model.total + 1, notice = Nothing }

        _ ->
            model


{-| The scales record after a level check: one level higher, at most the highest, when it passed, and unchanged otherwise.
-}
raisedAfterCheck : Time.Posix -> Scales -> Verdict -> Maybe Scales
raisedAfterCheck now scales verdict =
    if verdict.passed && scales.level < Level.highest then
        Just { scales | level = scales.level + 1, levelSetAt = now }

    else
        Nothing



-- EVENTS


onTick : Session -> Model -> ( Model, Cmd Msg )
onTick _ model =
    ( model, Cmd.none )


onPlaybackStarted : Float -> Model -> Model
onPlaybackStarted originMs =
    mapRun (ScalesExerciseRun.withOrigin originMs)


onPlaybackPosition : Int -> Model -> Model
onPlaybackPosition index =
    mapRun (ScalesExerciseRun.reach index)


{-| Scores the item once its playback ends, and records the attempt.
-}
onPlaybackEnded : Session -> Model -> ( Model, Cmd Msg, List Effect )
onPlaybackEnded session model =
    case Maybe.andThen (ScalesExerciseRun.finish session.now) model.run of
        Just ( finished, buildAttempt ) ->
            ( { model | run = Just finished, checkAttempts = model.checkAttempts ++ [ buildAttempt "" ] }
            , Cmd.none
            , [ RecordScaleAttempt buildAttempt ]
            )

        Nothing ->
            ( model, Cmd.none, [] )


{-| Marks a key while playing, and sounds it when the user has chosen to hear their own notes.
-}
onNoteOn : Session -> Timing -> Int -> Model -> ( Model, Cmd Msg )
onNoteOn session timing midi model =
    ( mapRun (ScalesExerciseRun.strike timing midi) model
    , if session.data.settings.hearOwnNotes then
        Outgoing.playNotes session.data.settings.soundOutput [ ScheduledNote midi 0.6 ]

      else
        Cmd.none
    )


mapRun : (Run -> Run) -> Model -> Model
mapRun change model =
    { model | run = Maybe.map change model.run }
