module Page.Exercise exposing (Effect(..), Model, Msg(..), Verdict, init, isCountdownOptional, onExcerptBuilt, onExcerptFailed, onNoteOn, onPlaybackEnded, onPlaybackPosition, onPlaybackStarted, onTick, update)

{-| The exercise screen: works through the exercises chosen for a request one at a time, records each attempt, and judges a level check.
The steps of one exercise are in `Page.ExerciseRun`, and the view is in `Page.ExerciseView`.

Exercise ids come from the seed `Main` hands to `init`, which returns the seed it leaves.
An exercise's id doubles as the id of the request for its excerpt, and the exercise is stored with its first attempt,
so that an exercise stopped early leaves nothing behind.

-}

import Bridge.Outgoing as Outgoing
import Dict
import Id
import Library.Piece as Piece
import Page.ExerciseRun as ExerciseRun exposing (Phase(..), Run)
import Practice.Engine exposing (Timing)
import Random
import Score.Schedule exposing (ScheduledNote)
import Score.Step exposing (Step)
import Session exposing (Session)
import SightReading exposing (SightReading, Sources(..))
import SightReading.Exercise exposing (Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Outcome as Outcome
import SightReading.Placement as Placement exposing (Next(..))
import SightReading.Request exposing (Request(..))
import SightReading.Select as Select exposing (Slot)


type alias Model =
    { request : Request
    , run : Maybe Run
    , upcoming : List ( String, Slot )
    , position : Int
    , total : Int
    , notice : Maybe String
    , checkAttempts : List ExerciseAttempt
    , verdict : Maybe Verdict
    , countdownOff : Bool
    , seed : Random.Seed
    , placementLevel : Int
    , placedAt : Maybe Int
    }


type alias Verdict =
    { passed : Bool
    , fellShort : List String
    }


type Msg
    = ScoreLoaded (List Step)
    | ScoreFailed
    | IntroductionDone
    | StartPressed
    | CountdownToggled
    | StopPressed
    | NextPressed
    | AgainPressed
    | OpenPiecePressed String
    | RetryPressed
    | DonePressed


type Effect
    = RecordExercise Exercise
    | RecordExerciseAttempt (String -> ExerciseAttempt)
    | SaveSightReading SightReading
    | OpenPiece String
    | Finished


init : Session -> Random.Seed -> Request -> ( Model, Cmd Msg, Random.Seed )
init session seed request =
    let
        ( slots, chosenSeed ) =
            slotsFor session request seed

        ( ids, idSeed ) =
            Random.step (Random.list (List.length slots) Id.generator) chosenSeed

        ( pageSeedStart, mainSeed ) =
            Random.step (Random.int 0 1000000000) idSeed

        empty =
            { request = request, run = Nothing, upcoming = List.map2 Tuple.pair ids slots, position = 0, total = List.length slots, notice = shortSetNotice session request (List.length slots), checkAttempts = [], verdict = Nothing, countdownOff = False, seed = Random.initialSeed pageSeedStart, placementLevel = Placement.firstLevel, placedAt = Nothing }

        ( model, cmd ) =
            case storedRunFor session request of
                Just run ->
                    ( { empty | run = Just run, position = 1, total = 1 }, Cmd.none )

                Nothing ->
                    startNext session empty
    in
    ( model, cmd, mainSeed )


slotsFor : Session -> Request -> Random.Seed -> ( List Slot, Random.Seed )
slotsFor session request seed =
    let
        context =
            contextOf session
    in
    case request of
        DailySet ->
            Select.dailySet context seed
                |> Tuple.mapFirst (\slots -> List.drop (List.length slots - Select.remainingToday context) slots)

        ExtraExercise ->
            Select.extraExercise context seed |> Tuple.mapFirst maybeToList

        PatternPractice patternId ->
            Select.forPattern patternId context seed |> Tuple.mapFirst maybeToList

        LevelCheck ->
            Select.levelCheck context seed

        Placement ->
            placementSlot session Placement.firstLevel seed |> Tuple.mapFirst maybeToList

        _ ->
            ( [], seed )


{-| An exercise at the full bounds of the level, never seen before, whatever level the user is at.
-}
placementSlot : Session -> Int -> Random.Seed -> ( Maybe Slot, Random.Seed )
placementSlot session level seed =
    let
        context =
            contextOf session

        atLevel =
            { context | sightReading = (\current -> { current | level = level }) context.sightReading }
    in
    Select.levelCheck atLevel seed |> Tuple.mapFirst List.head


{-| A note for a daily set that the user's own pieces alone could not fill, when the built-in pieces are left out.
-}
shortSetNotice : Session -> Request -> Int -> Maybe String
shortSetNotice session request chosen =
    let
        context =
            contextOf session
    in
    case ( request, context.sightReading.sources ) of
        ( DailySet, OwnPieces ) ->
            if chosen < Select.remainingToday context then
                Just "Too few passages from your own pieces fit your level to fill today's set. Include the built-in pieces in the options for a full set."

            else
                Nothing

        _ ->
            Nothing


storedRunFor : Session -> Request -> Maybe Run
storedRunFor session request =
    case request of
        RepeatExercise exerciseId ->
            findExercise session exerciseId |> Maybe.map ExerciseRun.stored

        ViewAttempt attemptId ->
            List.filter (\attempt -> attempt.id == attemptId) session.data.exerciseAttempts
                |> List.head
                |> Maybe.andThen (\attempt -> findExercise session attempt.exerciseId |> Maybe.map (\exercise -> ExerciseRun.past exercise attempt))

        _ ->
            Nothing


contextOf : Session -> Select.Context
contextOf session =
    let
        piecesById =
            Dict.fromList (List.map (\piece -> ( piece.id, piece )) (Session.pieces session))

        sourcesOf analysis =
            case Dict.get analysis.pieceId piecesById of
                Just piece ->
                    List.map (\candidate -> { pieceId = analysis.pieceId, composer = piece.composer, isBuiltIn = Piece.isBuiltIn piece, candidate = candidate }) analysis.candidates

                Nothing ->
                    []
    in
    { sightReading = sightReadingOf session
    , sources = List.concatMap sourcesOf (Dict.values (Session.analyses session))
    , exercises = session.data.exercises
    , attempts = session.data.exerciseAttempts
    , now = session.now
    , zone = session.zone
    }


{-| Moves on to the next chosen exercise and asks for its excerpt, skipping any whose piece is gone.
-}
startNext : Session -> Model -> ( Model, Cmd Msg )
startNext session model =
    case model.upcoming of
        ( id, slot ) :: rest ->
            let
                next =
                    { model | upcoming = rest, position = model.position + 1 }
            in
            case Session.findPiece slot.source.pieceId session of
                Just piece ->
                    ( { next | run = Just (ExerciseRun.fresh session.now (Outcome.attemptKind model.request slot.role) id slot) }
                    , Outgoing.buildExcerpt id piece { firstMeasure = slot.source.candidate.segment.firstMeasure, lastMeasure = slot.source.candidate.segment.lastMeasure, adaptations = slot.adaptations, tempoBpm = slot.tempoBpm }
                    )

                Nothing ->
                    skip session next

        [] ->
            ( { model | run = Nothing }, Cmd.none )


skip : Session -> Model -> ( Model, Cmd Msg )
skip session model =
    startNext session { model | notice = Just ("Exercise " ++ String.fromInt model.position ++ " could not be prepared and was skipped.") }



-- UPDATE


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        ScoreLoaded steps ->
            ( mapRun (ExerciseRun.loaded session steps) model, Cmd.none, [] )

        ScoreFailed ->
            noEffects (skip session model)

        IntroductionDone ->
            ( mapRun (\run -> { run | phase = Looking session.now Nothing }) model, Cmd.none, [] )

        StartPressed ->
            noEffects (begin session model)

        CountdownToggled ->
            ( { model | countdownOff = not model.countdownOff }, Cmd.none, [] )

        StopPressed ->
            ( model, Outgoing.stopPlayback, [ Finished ] )

        NextPressed ->
            moveOn session model

        AgainPressed ->
            case ( model.run, Maybe.andThen (\run -> storedRunFor session (RepeatExercise run.exercise.id)) model.run ) of
                ( Just run, Just repeat ) ->
                    ( { model | run = Just (ExerciseRun.again session.now repeat.exercise run) }, Cmd.none, [] )

                _ ->
                    ( model, Cmd.none, [] )

        OpenPiecePressed pieceId ->
            ( model, Outgoing.stopPlayback, [ OpenPiece pieceId ] )

        RetryPressed ->
            let
                ( retried, cmd, _ ) =
                    init session model.seed model.request
            in
            ( retried, cmd, [] )

        DonePressed ->
            ( model, Cmd.none, [ Finished ] )


moveOn : Session -> Model -> ( Model, Cmd Msg, List Effect )
moveOn session model =
    if model.request == Placement then
        movePlacement session model

    else if model.request == LevelCheck && List.isEmpty model.upcoming && model.verdict == Nothing then
        let
            outcome =
                Outcome.afterLevelCheck session.now (sightReadingOf session) model.checkAttempts
        in
        ( { model | run = Nothing, verdict = Just { passed = outcome.passed, fellShort = outcome.fellShort } }
        , Cmd.none
        , List.map SaveSightReading (maybeToList outcome.raised)
        )

    else if List.isEmpty model.upcoming then
        ( model, Cmd.none, [ Finished ] )

    else
        noEffects (startNext session { model | notice = Nothing })


{-| Decides from the exercise just read whether to read the next level or to place the user.
-}
movePlacement : Session -> Model -> ( Model, Cmd Msg, List Effect )
movePlacement session model =
    case Maybe.map (.notes >> Placement.afterExercise model.placementLevel) (List.head (List.reverse model.checkAttempts)) of
        Just (ReadLevel level) ->
            readPlacementLevel session level model

        Just (PlacedAt level) ->
            placeAt session level model

        Nothing ->
            ( model, Cmd.none, [ Finished ] )


readPlacementLevel : Session -> Int -> Model -> ( Model, Cmd Msg, List Effect )
readPlacementLevel session level model =
    case placementSlot session level model.seed of
        ( Just slot, chosenSeed ) ->
            let
                ( id, idSeed ) =
                    Random.step Id.generator chosenSeed
            in
            noEffects (startNext session { model | upcoming = [ ( id, slot ) ], seed = idSeed, placementLevel = level, notice = Nothing })

        ( Nothing, _ ) ->
            placeAt session (Placement.whenNoneFits level) model


placeAt : Session -> Int -> Model -> ( Model, Cmd Msg, List Effect )
placeAt session level model =
    ( { model | run = Nothing, placedAt = Just level }
    , Cmd.none
    , [ SaveSightReading (Outcome.afterPlacement session.now level (sightReadingOf session)) ]
    )


begin : Session -> Model -> ( Model, Cmd Msg )
begin session model =
    case model.run of
        Just run ->
            case run.phase of
                Looking _ _ ->
                    ExerciseRun.begin session run |> Tuple.mapFirst (\started -> { model | run = Just started })

                _ ->
                    ( model, Cmd.none )

        Nothing ->
            ( model, Cmd.none )



-- EVENTS


onExcerptBuilt : String -> String -> Model -> Model
onExcerptBuilt requestId musicXml model =
    if isAwaiting requestId model then
        mapRun (ExerciseRun.built musicXml) model

    else
        model


onExcerptFailed : Session -> String -> Model -> ( Model, Cmd Msg )
onExcerptFailed session requestId model =
    if isAwaiting requestId model then
        skip session model

    else
        ( model, Cmd.none )


isAwaiting : String -> Model -> Bool
isAwaiting requestId model =
    case model.run of
        Just run ->
            run.exercise.id == requestId && run.phase == Building

        Nothing ->
            False


{-| Starts playing when the look phase's countdown runs out, unless the user turned it off.
-}
onTick : Session -> Model -> ( Model, Cmd Msg )
onTick session model =
    case Maybe.map .phase model.run of
        Just (Looking startedAt _) ->
            if ExerciseRun.isLookOver session startedAt && not (model.countdownOff && isCountdownOptional session) then
                begin session model

            else
                ( model, Cmd.none )

        _ ->
            ( model, Cmd.none )


{-| The look phase's countdown can be turned off at Levels 1 and 2.
-}
isCountdownOptional : Session -> Bool
isCountdownOptional session =
    (sightReadingOf session).level <= 2


onPlaybackStarted : Float -> Model -> Model
onPlaybackStarted originMs =
    mapRun (ExerciseRun.withOrigin originMs)


onPlaybackPosition : Int -> Model -> Model
onPlaybackPosition index =
    mapRun (ExerciseRun.reach index)


{-| Scores the exercise once its playback ends, and records the attempt, and the exercise with its first attempt.
-}
onPlaybackEnded : Session -> Model -> ( Model, Cmd Msg, List Effect )
onPlaybackEnded session model =
    case Maybe.andThen (ExerciseRun.finish session.now) model.run of
        Just ( finished, buildAttempt ) ->
            ( { model
                | run = Just { finished | isRecorded = True }
                , checkAttempts = model.checkAttempts ++ [ buildAttempt "" ]
              }
            , Cmd.none
            , (if finished.isRecorded then
                []

               else
                [ RecordExercise finished.exercise ]
              )
                ++ [ RecordExerciseAttempt buildAttempt ]
            )

        Nothing ->
            ( model, Cmd.none, [] )


{-| Marks a key while playing, remembers it while the user looks the excerpt over, and sounds it when the user has chosen to hear their own notes.
-}
onNoteOn : Session -> Timing -> Int -> Model -> ( Model, Cmd Msg )
onNoteOn session timing midi model =
    ( mapRun (ExerciseRun.strike timing midi) model
    , if session.data.settings.hearOwnNotes then
        Outgoing.playNotes session.data.settings.soundOutput [ ScheduledNote midi 0.6 ]

      else
        Cmd.none
    )



-- HELPERS


mapRun : (Run -> Run) -> Model -> Model
mapRun change model =
    { model | run = Maybe.map change model.run }


noEffects : ( Model, Cmd Msg ) -> ( Model, Cmd Msg, List Effect )
noEffects ( model, cmd ) =
    ( model, cmd, [] )


findExercise : Session -> String -> Maybe Exercise
findExercise session exerciseId =
    List.filter (\exercise -> exercise.id == exerciseId) session.data.exercises |> List.head


sightReadingOf : Session -> SightReading
sightReadingOf session =
    Maybe.withDefault SightReading.default session.data.sightReading


maybeToList : Maybe a -> List a
maybeToList =
    Maybe.map List.singleton >> Maybe.withDefault []
