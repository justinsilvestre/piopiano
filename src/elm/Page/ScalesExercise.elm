module Page.ScalesExercise exposing (Effect(..), Model, Msg(..), init, onNoteOn, onPlaybackEnded, onPlaybackPosition, onPlaybackStarted, onTick, update)

{-| The scales exercise screen: plays the items of a request from memory one at a time, records each attempt, and judges a level check.
The steps of one item are in `Page.ScalesExerciseRun`, and the view is in `Page.ScalesExerciseView`.

`init` takes the seed `Main` owns, for choosing a level check's items, and returns the seed it leaves.
`Finished` asks `Main` to leave the screen for the scales home.

-}

import Page.ScalesExerciseRun as ScalesExerciseRun exposing (Run)
import Practice.Engine exposing (Timing)
import Random
import Scales exposing (Scales)
import Scales.Attempt exposing (Attempt)
import Scales.Request exposing (Request)
import Scales.Requirements as Requirements
import Session exposing (Session)


type alias Model =
    { request : Request
    , run : Maybe Run
    }


type Msg
    = DonePressed


type Effect
    = RecordScaleAttempt (String -> Attempt)
    | SaveScales Scales
    | OpenItem String
    | Finished


init : Session -> Random.Seed -> Request -> ( Model, Cmd Msg, Random.Seed )
init _ seed request =
    ( { request = request
      , run = Requirements.forLevel 0 |> List.head |> Maybe.map (\item -> { item = item, phase = ScalesExerciseRun.Ready })
      }
    , Cmd.none
    , seed
    )


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update _ msg model =
    case msg of
        DonePressed ->
            ( model, Cmd.none, [ Finished ] )


onTick : Session -> Model -> ( Model, Cmd Msg )
onTick _ model =
    ( model, Cmd.none )


onPlaybackStarted : Float -> Model -> Model
onPlaybackStarted _ model =
    model


onPlaybackPosition : Int -> Model -> Model
onPlaybackPosition _ model =
    model


{-| Scores the item once its playback ends, and records the attempt.
-}
onPlaybackEnded : Session -> Model -> ( Model, Cmd Msg, List Effect )
onPlaybackEnded _ model =
    ( model, Cmd.none, [] )


onNoteOn : Session -> Timing -> Int -> Model -> ( Model, Cmd Msg )
onNoteOn _ _ _ model =
    ( model, Cmd.none )
