module Page.Piece exposing (Activity(..), Effect(..), Model, Msg(..), Practice, RangePick(..), ScoreInfo, ScoreState(..), SectionForm, activeRange, activeSectionId, init, onNoteOn, onPlaybackEnded, onPlaybackPosition, update)

{-| The state and behaviour of the score view: listening, practicing, sections, and the cursor.
The rendering lives in `Page.PieceView`.
-}

import Bridge.Outgoing as Outgoing
import Library.Piece exposing (Piece)
import Library.Section exposing (Section)
import List.Extra
import Practice.Engine as Engine exposing (Engine)
import Progress.Attempt exposing (Attempt, Mode(..))
import Score.Hand as Hand exposing (Hands(..))
import Score.Schedule as Schedule exposing (ScheduledNote)
import Score.Step as Step exposing (Step)
import Session exposing (Session)
import Time


type alias Model =
    { piece : Piece
    , score : ScoreState
    , cursor : Int
    , zoomPercent : Int
    , hands : Hands
    , tempoPercent : Int
    , loop : Bool
    , selectedSectionId : Maybe String
    , temporaryRange : Maybe ( Int, Int )
    , rangePick : RangePick
    , activity : Activity
    , sectionForm : Maybe SectionForm
    , historySectionId : Maybe String
    , keyboardShown : Bool
    , correctMidis : List Int
    , wrongMidi : Maybe Int
    }


type ScoreState
    = Loading
    | Failed String
    | Loaded ScoreInfo


type alias ScoreInfo =
    { steps : List Step
    , firstMeasure : Int
    , lastMeasure : Int
    }


type RangePick
    = NotPicking
    | PickingStart
    | PickingEnd Int


type Activity
    = Idle
    | Listening
    | Practicing Practice
    | Summary Engine.Summary Int


type alias Practice =
    { engine : Engine
    , startedAt : Time.Posix
    }


type alias SectionForm =
    { id : Maybe String
    , name : String
    , start : String
    , end : String
    , error : Maybe String
    }


type Msg
    = ScoreLoaded ScoreInfo
    | ScoreFailed String
    | MeasureTapped Int
    | ZoomChanged Int
    | HandsChosen Hands
    | TempoChanged Int
    | LoopToggled
    | SectionSelected (Maybe String)
    | RangePickStarted
    | RangePickCancelled
    | TemporaryRangeCleared
    | SaveTemporaryPressed
    | NewSectionPressed
    | EditSectionPressed Section
    | SectionFormChanged SectionForm
    | SectionFormSubmitted
    | SectionFormCancelled
    | DeleteSectionPressed String
    | HistoryToggled String
    | PlayPressed
    | PausePressed
    | StopPressed
    | PracticePressed
    | PracticeStopped
    | SummaryDismissed
    | KeyboardToggled
    | ScreenKeyPressed Int
    | ScreenKeyReleased Int


type Effect
    = RecordAttempt (String -> Attempt)
    | CreateSection (String -> Section)
    | UpdateSection Section
    | DeleteSection String
    | KeyPressed Int
    | KeyReleased Int


init : Piece -> Model
init piece =
    { piece = piece
    , score = Loading
    , cursor = 0
    , zoomPercent = 100
    , hands = Both
    , tempoPercent = 100
    , loop = False
    , selectedSectionId = Nothing
    , temporaryRange = Nothing
    , rangePick = NotPicking
    , activity = Idle
    , sectionForm = Nothing
    , historySectionId = Nothing
    , keyboardShown = False
    , correctMidis = []
    , wrongMidi = Nothing
    }



-- RANGE AND STEPS


{-| The measures that listening and practicing cover: a temporary range, the selected section,
or the whole piece.
-}
activeRange : Session -> Model -> Maybe ( Int, Int )
activeRange session model =
    case ( model.score, model.temporaryRange ) of
        ( Loaded _, Just range ) ->
            Just range

        ( Loaded info, Nothing ) ->
            model.selectedSectionId
                |> Maybe.andThen (\id -> List.Extra.find (\section -> section.id == id) (Session.sectionsForPiece model.piece.id session))
                |> Maybe.map (\section -> ( section.startMeasure, section.endMeasure ))
                |> Maybe.withDefault ( info.firstMeasure, info.lastMeasure )
                |> Just

        _ ->
            Nothing


{-| The id progress is recorded against: a saved section's id, or the piece's own id for the whole piece.
A temporary range has no id, so nothing is recorded for it.
-}
activeSectionId : Model -> Maybe String
activeSectionId model =
    case model.temporaryRange of
        Just _ ->
            Nothing

        Nothing ->
            Just (Maybe.withDefault model.piece.id model.selectedSectionId)


activeSteps : Session -> Model -> List Step
activeSteps session model =
    case ( model.score, activeRange session model ) of
        ( Loaded info, Just ( first, last ) ) ->
            Step.inMeasures first last info.steps

        _ ->
            []


rangeStartIndex : Session -> Model -> Int
rangeStartIndex session model =
    activeSteps session model |> List.head |> Maybe.map .index |> Maybe.withDefault 0


firstStepOfMeasure : Int -> List Step -> Maybe Step
firstStepOfMeasure measure =
    List.Extra.find (\step -> step.measureNumber == measure)



-- UPDATE


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        ScoreLoaded info ->
            let
                loaded =
                    { model | score = Loaded info }
            in
            ( { loaded | cursor = rangeStartIndex session loaded }, Cmd.none, [] )

        ScoreFailed reason ->
            ( { model | score = Failed reason }, Cmd.none, [] )

        MeasureTapped measure ->
            measureTapped session measure model

        ZoomChanged zoom ->
            ( { model | zoomPercent = clamp 40 200 zoom }, Cmd.none, [] )

        HandsChosen hands ->
            restartIfListening session { model | hands = hands }

        TempoChanged tempo ->
            restartIfListening session { model | tempoPercent = clamp 20 150 tempo }

        LoopToggled ->
            restartIfListening session { model | loop = not model.loop }

        SectionSelected sectionId ->
            selectRange session { model | selectedSectionId = sectionId, temporaryRange = Nothing, rangePick = NotPicking }

        RangePickStarted ->
            ( { model | rangePick = PickingStart }, Cmd.none, [] )

        RangePickCancelled ->
            ( { model | rangePick = NotPicking }, Cmd.none, [] )

        TemporaryRangeCleared ->
            selectRange session { model | temporaryRange = Nothing }

        SaveTemporaryPressed ->
            ( { model | sectionForm = model.temporaryRange |> Maybe.map (\( start, end ) -> emptyForm start end) }, Cmd.none, [] )

        NewSectionPressed ->
            ( { model | sectionForm = activeRange session model |> Maybe.map (\( start, end ) -> emptyForm start end) }, Cmd.none, [] )

        EditSectionPressed section ->
            ( { model | sectionForm = Just { id = Just section.id, name = section.name, start = String.fromInt section.startMeasure, end = String.fromInt section.endMeasure, error = Nothing } }, Cmd.none, [] )

        SectionFormChanged form ->
            ( { model | sectionForm = Just form }, Cmd.none, [] )

        SectionFormSubmitted ->
            submitSectionForm session model

        SectionFormCancelled ->
            ( { model | sectionForm = Nothing }, Cmd.none, [] )

        DeleteSectionPressed sectionId ->
            let
                deselected =
                    if model.selectedSectionId == Just sectionId then
                        { model | selectedSectionId = Nothing }

                    else
                        model
            in
            ( deselected, Cmd.none, [ DeleteSection sectionId ] )

        HistoryToggled sectionId ->
            ( { model
                | historySectionId =
                    if model.historySectionId == Just sectionId then
                        Nothing

                    else
                        Just sectionId
              }
            , Cmd.none
            , []
            )

        PlayPressed ->
            startListening session model.cursor model

        PausePressed ->
            ( { model | activity = Idle }, Outgoing.stopPlayback, [] )

        StopPressed ->
            ( { model | activity = Idle, cursor = rangeStartIndex session model }, Outgoing.stopPlayback, [] )

        PracticePressed ->
            startPracticing session model

        PracticeStopped ->
            ( { model | activity = Idle, correctMidis = [], wrongMidi = Nothing, cursor = rangeStartIndex session model }, Outgoing.stopSounds, [] )

        SummaryDismissed ->
            ( { model | activity = Idle, cursor = rangeStartIndex session model }, Cmd.none, [] )

        KeyboardToggled ->
            ( { model | keyboardShown = not model.keyboardShown }, Cmd.none, [] )

        ScreenKeyPressed midi ->
            ( model, Cmd.none, [ KeyPressed midi ] )

        ScreenKeyReleased midi ->
            ( model, Cmd.none, [ KeyReleased midi ] )


selectRange : Session -> Model -> ( Model, Cmd Msg, List Effect )
selectRange session model =
    let
        stopped =
            { model | activity = Idle, correctMidis = [], wrongMidi = Nothing }
    in
    ( { stopped | cursor = rangeStartIndex session stopped }, Outgoing.stopPlayback, [] )


measureTapped : Session -> Int -> Model -> ( Model, Cmd Msg, List Effect )
measureTapped session measure model =
    case model.rangePick of
        PickingStart ->
            ( { model | rangePick = PickingEnd measure }, Cmd.none, [] )

        PickingEnd start ->
            selectRange session { model | rangePick = NotPicking, temporaryRange = Just ( min start measure, max start measure ), selectedSectionId = Nothing }

        NotPicking ->
            case firstStepOfMeasure measure (activeSteps session model) of
                Nothing ->
                    ( model, Cmd.none, [] )

                Just step ->
                    moveTo session step model


moveTo : Session -> Step -> Model -> ( Model, Cmd Msg, List Effect )
moveTo session step model =
    case model.activity of
        Listening ->
            startListening session step.index model

        Practicing practice ->
            let
                position =
                    List.Extra.findIndex (\candidate -> candidate.index == step.index) (activeSteps session model) |> Maybe.withDefault 0

                engine =
                    Engine.jumpTo position practice.engine
            in
            ( { model | activity = Practicing { practice | engine = engine }, cursor = cursorFor engine model.cursor, correctMidis = [], wrongMidi = Nothing }, Cmd.none, [] )

        _ ->
            ( { model | cursor = step.index }, Cmd.none, [] )



-- LISTENING


startListening : Session -> Int -> Model -> ( Model, Cmd Msg, List Effect )
startListening session fromIndex model =
    let
        steps =
            activeSteps session model

        start =
            if model.loop then
                rangeStartIndex session model

            else
                fromIndex

        schedule =
            Schedule.build { hands = model.hands, tempoPercent = model.tempoPercent } (List.filter (\step -> step.index >= start) steps)
    in
    if List.isEmpty schedule then
        ( model, Cmd.none, [] )

    else
        ( { model | activity = Listening, cursor = start }, Outgoing.startPlayback session.data.settings.soundOutput model.loop schedule, [] )


restartIfListening : Session -> Model -> ( Model, Cmd Msg, List Effect )
restartIfListening session model =
    case model.activity of
        Listening ->
            startListening session model.cursor model

        _ ->
            ( model, Cmd.none, [] )


onPlaybackPosition : Int -> Model -> Model
onPlaybackPosition index model =
    case model.activity of
        Listening ->
            { model | cursor = index }

        _ ->
            model


onPlaybackEnded : Session -> Model -> Model
onPlaybackEnded session model =
    case model.activity of
        Listening ->
            { model | activity = Idle, cursor = rangeStartIndex session model }

        _ ->
            model



-- PRACTICING


startPracticing : Session -> Model -> ( Model, Cmd Msg, List Effect )
startPracticing session model =
    let
        engine =
            Engine.start model.hands (activeSteps session model)
    in
    if Engine.isFinished engine then
        ( model, Cmd.none, [] )

    else
        ( { model | activity = Practicing { engine = engine, startedAt = session.now }, cursor = cursorFor engine model.cursor, correctMidis = [], wrongMidi = Nothing }, Outgoing.stopPlayback, [] )


{-| Handles a key pressed on the instrument or the on-screen keyboard.
-}
onNoteOn : Session -> Int -> Model -> ( Model, Cmd Msg, List Effect )
onNoteOn session midi model =
    case model.activity of
        Practicing practice ->
            let
                ( engine, event ) =
                    Engine.noteOn midi practice.engine
            in
            applyEvent session midi event { model | activity = Practicing { practice | engine = engine } } practice.startedAt

        _ ->
            ( model, Cmd.none, [] )


applyEvent : Session -> Int -> Engine.Event -> Model -> Time.Posix -> ( Model, Cmd Msg, List Effect )
applyEvent session midi event model startedAt =
    let
        ownSound =
            if session.data.settings.hearOwnNotes then
                Outgoing.playNotes session.data.settings.soundOutput [ ScheduledNote midi 0.6 ]

            else
                Cmd.none
    in
    case ( event, model.activity ) of
        ( Engine.Advanced { to, passed }, Practicing practice ) ->
            ( { model | cursor = cursorFor practice.engine to, correctMidis = [], wrongMidi = Nothing }
            , Cmd.batch [ ownSound, accompaniment session model passed ]
            , []
            )

        ( Engine.ChordInProgress, Practicing practice ) ->
            ( { model | correctMidis = Engine.playedMidis practice.engine, wrongMidi = Nothing }, ownSound, [] )

        ( Engine.WrongNote wrong, _ ) ->
            ( { model | wrongMidi = Just wrong }, ownSound, [] )

        ( Engine.Finished summary, Practicing _ ) ->
            let
                durationMs =
                    Time.posixToMillis session.now - Time.posixToMillis startedAt

                lastPassed =
                    activeSteps session model |> List.reverse |> List.take 1
            in
            ( { model | activity = Summary summary durationMs, correctMidis = [], wrongMidi = Nothing }
            , Cmd.batch [ ownSound, accompaniment session model lastPassed ]
            , recordAttempt model summary durationMs startedAt
            )

        _ ->
            ( model, Cmd.none, [] )


{-| Sounds the notes of the hand the user is not practicing, for the steps just passed,
at the piece's tempo scaled by the tempo setting.
-}
accompaniment : Session -> Model -> List Step -> Cmd Msg
accompaniment session model passed =
    case Hand.other model.hands of
        Nothing ->
            Cmd.none

        Just otherHands ->
            let
                schedule =
                    Schedule.build { hands = otherHands, tempoPercent = model.tempoPercent } passed
                        |> List.filter (\step -> not (List.isEmpty step.notes))
            in
            if List.isEmpty schedule then
                Cmd.none

            else
                Outgoing.playSequence session.data.settings.soundOutput schedule


recordAttempt : Model -> Engine.Summary -> Int -> Time.Posix -> List Effect
recordAttempt model summary durationMs startedAt =
    case activeSectionId model of
        Nothing ->
            []

        Just sectionId ->
            [ RecordAttempt
                (\id ->
                    { id = id
                    , pieceId = model.piece.id
                    , sectionId = sectionId
                    , mode = PracticeMode
                    , hands = summary.hands
                    , tempoPercent = model.tempoPercent
                    , accuracy = summary.accuracy
                    , wrongNotes = summary.wrongCount
                    , stepsPlayed = summary.stepsCompleted
                    , startedAt = startedAt
                    , durationMs = durationMs
                    }
                )
            ]


cursorFor : Engine -> Int -> Int
cursorFor engine fallback =
    Engine.currentStep engine |> Maybe.map .index |> Maybe.withDefault fallback



-- SECTION FORM


emptyForm : Int -> Int -> SectionForm
emptyForm start end =
    { id = Nothing, name = "", start = String.fromInt start, end = String.fromInt end, error = Nothing }


submitSectionForm : Session -> Model -> ( Model, Cmd Msg, List Effect )
submitSectionForm session model =
    case ( model.sectionForm, model.score ) of
        ( Just form, Loaded info ) ->
            case validateForm info form of
                Err error ->
                    ( { model | sectionForm = Just { form | error = Just error } }, Cmd.none, [] )

                Ok ( name, start, end ) ->
                    saveSection session name start end form.id model

        _ ->
            ( model, Cmd.none, [] )


saveSection : Session -> String -> Int -> Int -> Maybe String -> Model -> ( Model, Cmd Msg, List Effect )
saveSection session name start end existingId model =
    let
        closed =
            { model | sectionForm = Nothing, temporaryRange = Nothing }
    in
    case existingId of
        Just id ->
            ( closed, Cmd.none, [ UpdateSection { id = id, pieceId = model.piece.id, name = name, startMeasure = start, endMeasure = end, createdAt = session.now } ] )

        Nothing ->
            ( closed, Cmd.none, [ CreateSection (\id -> { id = id, pieceId = model.piece.id, name = name, startMeasure = start, endMeasure = end, createdAt = session.now }) ] )


validateForm : ScoreInfo -> SectionForm -> Result String ( String, Int, Int )
validateForm info form =
    case ( String.toInt (String.trim form.start), String.toInt (String.trim form.end) ) of
        ( Just start, Just end ) ->
            if start > end then
                Err "The start measure must not come after the end measure."

            else if start < info.firstMeasure || end > info.lastMeasure then
                Err ("Measures run from " ++ String.fromInt info.firstMeasure ++ " to " ++ String.fromInt info.lastMeasure ++ ".")

            else if String.isEmpty (String.trim form.name) then
                Err "Give the section a name."

            else
                Ok ( String.trim form.name, start, end )

        _ ->
            Err "Start and end must be measure numbers."
