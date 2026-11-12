module Page.ScalesExerciseRun exposing (Done, Phase(..), Run, again, attemptKind, begin, finish, fresh, loaded, reach, stop, strike, tempoBpm, withOrigin)

{-| One scale or arpeggio played from memory on the scales exercise screen: its hidden score is rendered, the user gets ready, plays it with the click, and sees it scored.
-}

import Page.PiecePlay as PiecePlay
import Play.Engine as Engine
import Practice.Engine exposing (Timing)
import Scales.Attempt exposing (Attempt, Kind(..))
import Scales.Item as Item exposing (Item)
import Scales.Notation as Notation
import Scales.Request as Request exposing (Request)
import Scales.Speed as Speed
import Score.Hand exposing (Hands(..))
import Score.Step exposing (Step)
import Session exposing (Session)
import Time


{-| `level` is the scales level that sets the item's speed and notation, and `kind` the kind of attempt the run records.
`steps` are those of the item's score once it is rendered.
-}
type alias Run =
    { item : Item
    , level : Int
    , kind : Kind
    , musicXml : String
    , steps : List Step
    , phase : Phase
    }


{-| `Rendering` waits for the hidden score to report its steps. `Ready` shows what to play and waits for the user to start.
-}
type Phase
    = Rendering
    | Ready
    | Playing PiecePlay.Run
    | Finished Done


{-| A completed run and its scores. `play` keeps the marks of the notation.
-}
type alias Done =
    { play : PiecePlay.Run
    , summary : Engine.Summary
    }


{-| The kind of attempt the first run of an item records for a request. Playing one item on its own counts as playing it again, unlike a run of a practice sitting.
-}
attemptKind : Request -> Kind
attemptKind request =
    case request of
        Request.DailySet ->
            Daily

        Request.LevelCheck ->
            LevelCheck

        Request.PlayItem _ ->
            Again

        Request.Practice _ ->
            Practice


fresh : Int -> Kind -> Item -> Run
fresh level kind item =
    { item = item, level = level, kind = kind, musicXml = Notation.musicXml level item, steps = [], phase = Rendering }


{-| Takes the steps of the rendered score and gets ready to play.
-}
loaded : List Step -> Run -> Run
loaded steps run =
    case run.phase of
        Rendering ->
            { run | steps = steps, phase = Ready }

        _ ->
            run


{-| The click's beats per minute, as written in the score's tempo mark.
-}
tempoBpm : Run -> Int
tempoBpm run =
    Speed.beatsPerMinute run.level run.item



-- PLAYING


{-| Starts the count-in and the click at the written tempo. Both hands are scored, since a one-hand item's score holds only that hand.
-}
begin : Session -> Run -> ( Run, Cmd msg )
begin session run =
    let
        setup =
            { hands = Both
            , tempoPercent = 100
            , metronome = True
            , output = session.data.settings.soundOutput
            , now = session.now
            }
    in
    case ( run.phase, PiecePlay.start setup run.steps ) of
        ( Ready, Just ( play, cmd ) ) ->
            ( { run | phase = Playing play }, cmd )

        _ ->
            ( run, Cmd.none )


{-| Abandons a run being played, which records nothing.
-}
stop : Run -> Run
stop run =
    case run.phase of
        Playing _ ->
            { run | phase = Ready }

        _ ->
            run


withOrigin : Float -> Run -> Run
withOrigin originMs =
    mapPlay (PiecePlay.withOrigin originMs)


reach : Int -> Run -> Run
reach index =
    mapPlay (PiecePlay.reach index)


strike : Timing -> Int -> Run -> Run
strike timing midi =
    mapPlay (PiecePlay.strike timing midi)


mapPlay : (PiecePlay.Run -> PiecePlay.Run) -> Run -> Run
mapPlay change run =
    case run.phase of
        Playing play ->
            { run | phase = Playing (change play) }

        _ ->
            run


{-| Scores a run that has reached its end, and gives the attempt to record.
-}
finish : Time.Posix -> Run -> Maybe ( Run, String -> Attempt )
finish now run =
    case run.phase of
        Playing play ->
            let
                done =
                    { play = play, summary = PiecePlay.finish play }
            in
            Just ( { run | phase = Finished done }, attemptFor now run done )

        _ ->
            Nothing


attemptFor : Time.Posix -> Run -> Done -> String -> Attempt
attemptFor now run done id =
    { id = id
    , itemId = Item.id run.item
    , kind = run.kind
    , level = run.level
    , notes = done.summary.notes
    , timing = done.summary.timing
    , flow = done.summary.flow
    , tempoBpm = tempoBpm run
    , startedAt = PiecePlay.startedAt done.play
    , durationMs = Time.posixToMillis now - Time.posixToMillis (PiecePlay.startedAt done.play)
    }


{-| The same item played again after its score was shown, which is recorded as played again.
-}
again : Run -> Run
again run =
    case run.phase of
        Finished _ ->
            { run | kind = Again, phase = Ready }

        _ ->
            run
