module Page.SightReading exposing (Effect(..), Model, Msg(..), init, update)

{-| The sight-reading home: today's set, the level and its patterns, the level check, the history, and the options.
Everything shown is worked out from the session; the page keeps only which panels are open.
The view is in `Page.SightReadingView`.
-}

import Session exposing (Session)
import SightReading exposing (SightReading)
import SightReading.Request exposing (Request)
import Ui.InstrumentBadge as InstrumentBadge


type alias Model =
    { openPatternId : Maybe String
    , optionsOpen : Bool
    }


type Msg
    = LevelChosen Int
    | OptionsChanged SightReading
    | PatternToggled String
    | OptionsToggled
    | BeginPressed Request
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = BeginExercises Request
    | SaveSightReading SightReading
    | BadgeChanged InstrumentBadge.Msg


init : Model
init =
    { openPatternId = Nothing, optionsOpen = False }


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        LevelChosen level ->
            let
                current =
                    Maybe.withDefault SightReading.default session.data.sightReading
            in
            ( { model | openPatternId = Nothing }, Cmd.none, [ SaveSightReading { current | level = level, levelSetAt = session.now } ] )

        OptionsChanged sightReading ->
            ( model, Cmd.none, [ SaveSightReading sightReading ] )

        PatternToggled id ->
            ( { model | openPatternId = toggle id model.openPatternId }, Cmd.none, [] )

        OptionsToggled ->
            ( { model | optionsOpen = not model.optionsOpen }, Cmd.none, [] )

        BeginPressed request ->
            ( model, Cmd.none, [ BeginExercises request ] )

        BadgeMsg badgeMsg ->
            ( model, Cmd.none, [ BadgeChanged badgeMsg ] )


toggle : String -> Maybe String -> Maybe String
toggle id open =
    if open == Just id then
        Nothing

    else
        Just id
