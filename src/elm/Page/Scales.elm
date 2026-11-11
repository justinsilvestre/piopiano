module Page.Scales exposing (Effect(..), Model, Msg(..), init, update)

{-| The scales home: the level picker, the level's scales and arpeggios with their standing, what the app does not judge, and the level check once unlocked.
Everything shown is worked out from the session. The view is in `Page.ScalesView`.
-}

import Scales exposing (Scales)
import Session exposing (Session)
import Ui.InstrumentBadge as InstrumentBadge


type alias Model =
    {}


type Msg
    = LevelChosen Int
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = SaveScales Scales
    | BadgeChanged InstrumentBadge.Msg


init : Model
init =
    {}


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        LevelChosen level ->
            let
                dailyGoal =
                    session.data.scales |> Maybe.map .dailyGoal |> Maybe.withDefault Scales.defaultDailyGoal
            in
            ( model, Cmd.none, [ SaveScales { level = level, levelSetAt = session.now, dailyGoal = dailyGoal } ] )

        BadgeMsg badgeMsg ->
            ( model, Cmd.none, [ BadgeChanged badgeMsg ] )
