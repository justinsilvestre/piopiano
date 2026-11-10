module Page.Piece exposing (Activity(..), CursorBox, Effect(..), Model, Msg(..), Practice, RangePick(..), ScoreInfo, ScoreState(..), SectionForm, SuggestionList(..), activeKeySources, activeRange, activeSectionId, init, onNoteOff, onNoteOn, onPlaybackEnded, onPlaybackPosition, onPlaybackStarted, pieceKey, rangeKey, sectionKeySources, shownRange, update)

{-| The state and behaviour of the score view: listening, practicing, playing, sections, and the cursor.
The rendering lives in `Page.PieceView`.
-}

import Bridge.Outgoing as Outgoing
import Library.Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import List.Extra
import Page.PieceKeys as PieceKeys exposing (WorkedOutKeys)
import Page.PiecePlay as PiecePlay
import Page.SectionSuggestions as SectionSuggestions exposing (Suggested)
import Play.Engine as PlayEngine
import Play.Timing as Timing
import Practice.Engine as Engine exposing (Engine, Timing(..))
import Process
import Progress.Attempt exposing (Attempt, Mode(..))
import Score.Hand as Hand exposing (Hands(..))
import Score.Key as Key exposing (ChosenKey, Key)
import Score.Measure exposing (Measure)
import Score.Schedule as Schedule exposing (ScheduledNote)
import Score.Step as Step exposing (Step)
import Session exposing (Session)
import Task
import Time
import Ui.InstrumentBadge as InstrumentBadge


{-| How long, in milliseconds, without any key pressed before practice hints are put away.
-}
hintIdleMillis : Float
hintIdleMillis =
    5000


type alias Model =
    { piece : Piece
    , score : ScoreState
    , keys : WorkedOutKeys
    , pieceKeyPickerOpen : Bool
    , cursor : Int
    , zoomPercent : Int
    , hands : Hands
    , tempoPercent : Int
    , loop : Bool
    , metronome : Bool
    , selectedSectionId : Maybe String
    , temporaryRange : Maybe ( Int, Int )
    , rangePick : RangePick
    , sectionOffer : Maybe Int
    , activity : Activity
    , sectionForm : Maybe SectionForm
    , sectionsOpen : Bool
    , suggestions : SuggestionList
    , historySectionId : Maybe String
    , keyboardShown : Bool
    , correctMidis : List Int
    , wrongMidi : Maybe Int
    , cursorBox : Maybe CursorBox
    }


{-| Where the cursor is drawn, in pixels from the top left of the score.
-}
type alias CursorBox =
    { left : Float
    , top : Float
    , bottom : Float
    }


type ScoreState
    = Loading
    | Failed String
    | Loaded ScoreInfo


type alias ScoreInfo =
    { steps : List Step
    , measures : List Measure
    , firstMeasure : Int
    , lastMeasure : Int
    }


{-| The suggested sections, which are kept only while the piece is open: not asked for yet, none found, or those still listed.
-}
type SuggestionList
    = NotSuggested
    | NoneFound
    | Listed (List Suggested)


type RangePick
    = NotPicking
    | PickingStart
    | PickingEnd Int
    | Dividing ( Int, Int ) (List Int)


type Activity
    = Idle
    | Listening
    | Practicing Practice
    | Summary Engine.Summary Int
    | Playing PiecePlay.Run
    | PlaySummary PlayEngine.Summary Int


type alias Practice =
    { engine : Engine
    , startedAt : Time.Posix
    , keyPresses : Int
    }


{-| The form for naming a new section or changing an existing one, which it holds in `editing`.
A section made from a suggestion holds the suggestion's position in `suggestion`, so that the suggestion is removed once the section is saved.
-}
type alias SectionForm =
    { editing : Maybe Section
    , suggestion : Maybe Int
    , name : String
    , start : String
    , end : String
    , chosenKey : Maybe ChosenKey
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
    | MetronomeToggled
    | SectionsToggled
    | DividePressed Section
    | DivisionFinished
    | SectionSelected (Maybe String)
    | OfferedSectionChosen (Maybe String)
    | SectionOfferDismissed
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
    | SuggestPressed
    | SuggestionSelected Suggested
    | SuggestionKept Suggested
    | SuggestionEditPressed Suggested
    | SuggestionDismissed Suggested
    | AllSuggestionsKept
    | PieceKeyPickerToggled
    | PieceKeyChosen (Maybe ChosenKey)
    | HistoryToggled String
    | PlayPressed
    | PausePressed
    | StopPressed
    | PracticePressed
    | PracticeStopped
    | PlayModePressed
    | SummaryDismissed
    | KeyboardToggled
    | ScreenKeyPressed Int
    | ScreenKeyReleased Int
    | CursorPlaced CursorBox
    | ChordWindowElapsed Time.Posix
    | IdleTimeElapsed Int
    | BadgeMsg InstrumentBadge.Msg


type Effect
    = RecordAttempt (String -> Attempt)
    | CreateSection (String -> Section)
    | CreateSections (List (String -> Section))
    | UpdateSection Section
    | UpdatePiece Piece
    | DeleteSection String
    | KeyPressed Int
    | KeyReleased Int
    | BadgeChanged InstrumentBadge.Msg


init : Piece -> Model
init piece =
    { piece = piece
    , score = Loading
    , keys = PieceKeys.empty
    , pieceKeyPickerOpen = False
    , cursor = 0
    , zoomPercent = 100
    , hands = Both
    , tempoPercent = 100
    , loop = False
    , metronome = False
    , selectedSectionId = Nothing
    , temporaryRange = Nothing
    , rangePick = NotPicking
    , sectionOffer = Nothing
    , activity = Idle
    , sectionForm = Nothing
    , sectionsOpen = False
    , suggestions = NotSuggested
    , historySectionId = Nothing
    , keyboardShown = False
    , correctMidis = []
    , wrongMidi = Nothing
    , cursorBox = Nothing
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
            selectedSection session model
                |> Maybe.map (\section -> ( section.startMeasure, section.endMeasure ))
                |> Maybe.withDefault ( info.firstMeasure, info.lastMeasure )
                |> Just

        _ ->
            Nothing


{-| The measures to highlight on the score: the section being divided, or else the active range.
-}
shownRange : Session -> Model -> Maybe ( Int, Int )
shownRange session model =
    case model.rangePick of
        Dividing range _ ->
            Just range

        _ ->
            activeRange session model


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
            Step.inSectionOnce first last info.steps

        _ ->
            []


rangeStartIndex : Session -> Model -> Int
rangeStartIndex session model =
    activeSteps session model |> List.head |> Maybe.map .index |> Maybe.withDefault 0


firstStepOfMeasure : Int -> List Step -> Maybe Step
firstStepOfMeasure measure =
    List.Extra.find (\step -> step.measureNumber == measure)



-- KEYS


{-| The key shown for the piece: the user's choice, if any, or else the key the app worked out.
-}
pieceKey : Model -> Maybe Key
pieceKey model =
    Key.shown model.piece.chosenKey (PieceKeys.ofPiece model.keys)


{-| The key the app works out for an inclusive range of measures.
-}
rangeKey : Model -> ( Int, Int ) -> Maybe Key
rangeKey model range =
    case model.score of
        Loaded info ->
            PieceKeys.ofRange info.steps range model.keys

        _ ->
            Nothing


{-| What the user chose as a section's key, if anything, and the key the app worked out for it.
The section covering the whole piece has the piece's key.
-}
sectionKeySources : Model -> Section -> ( Maybe ChosenKey, Maybe Key )
sectionKeySources model section =
    if section.id == model.piece.id then
        ( model.piece.chosenKey, PieceKeys.ofPiece model.keys )

    else
        ( section.chosenKey, rangeKey model ( section.startMeasure, section.endMeasure ) )


{-| What the user chose as the key of what listening and practicing cover, if anything, and the key the app
worked out for it. What they cover is a temporary range, the selected section, or the whole piece.
-}
activeKeySources : Session -> Model -> ( Maybe ChosenKey, Maybe Key )
activeKeySources session model =
    case ( model.temporaryRange, selectedSection session model ) of
        ( Just range, _ ) ->
            ( Nothing, rangeKey model range )

        ( Nothing, Just section ) ->
            sectionKeySources model section

        ( Nothing, Nothing ) ->
            ( model.piece.chosenKey, PieceKeys.ofPiece model.keys )


selectedSection : Session -> Model -> Maybe Section
selectedSection session model =
    model.selectedSectionId
        |> Maybe.andThen (\id -> List.Extra.find (\section -> section.id == id) (Session.sectionsForPiece model.piece.id session))


rememberKeys : List ( Int, Int ) -> Model -> Model
rememberKeys ranges model =
    case model.score of
        Loaded info ->
            { model | keys = PieceKeys.remember info.steps ranges model.keys }

        _ ->
            model



-- UPDATE


update : Session -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update session msg model =
    case msg of
        ScoreLoaded info ->
            let
                ranges =
                    List.map (\section -> ( section.startMeasure, section.endMeasure )) (Session.sectionsForPiece model.piece.id session)

                loaded =
                    { model | score = Loaded info, keys = PieceKeys.workOut info.steps ranges }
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
            restartSounds session { model | tempoPercent = clamp 20 150 tempo }

        LoopToggled ->
            restartIfListening session { model | loop = not model.loop }

        MetronomeToggled ->
            restartSounds session { model | metronome = not model.metronome }

        SectionsToggled ->
            ( { model | sectionsOpen = not model.sectionsOpen }, Cmd.none, [] )

        DividePressed section ->
            ( { model | rangePick = Dividing ( section.startMeasure, section.endMeasure ) [], sectionsOpen = False, sectionOffer = Nothing }, Cmd.none, [] )

        DivisionFinished ->
            finishDivision session model

        SectionSelected sectionId ->
            selectRange session { model | selectedSectionId = sectionId, temporaryRange = Nothing, rangePick = NotPicking, sectionsOpen = False, sectionOffer = Nothing }

        OfferedSectionChosen sectionId ->
            chooseOfferedSection session sectionId model

        SectionOfferDismissed ->
            ( { model | sectionOffer = Nothing }, Cmd.none, [] )

        RangePickStarted ->
            ( { model | rangePick = PickingStart, sectionsOpen = False, sectionOffer = Nothing }, Cmd.none, [] )

        RangePickCancelled ->
            ( { model | rangePick = NotPicking }, Cmd.none, [] )

        TemporaryRangeCleared ->
            selectRange session { model | temporaryRange = Nothing }

        SaveTemporaryPressed ->
            ( { model | sectionForm = model.temporaryRange |> Maybe.map (\( start, end ) -> emptyForm start end) }, Cmd.none, [] )

        NewSectionPressed ->
            ( { model | sectionForm = activeRange session model |> Maybe.map (\( start, end ) -> emptyForm start end) }, Cmd.none, [] )

        EditSectionPressed section ->
            ( { model | sectionForm = Just { editing = Just section, suggestion = Nothing, name = section.name, start = String.fromInt section.startMeasure, end = String.fromInt section.endMeasure, chosenKey = section.chosenKey, error = Nothing } }, Cmd.none, [] )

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

        SuggestPressed ->
            ( suggest model, Cmd.none, [] )

        SuggestionSelected suggested ->
            let
                range =
                    ( suggested.startMeasure, suggested.endMeasure )
            in
            selectRange session (rememberKeys [ range ] { model | temporaryRange = Just range, selectedSectionId = Nothing, rangePick = NotPicking, sectionsOpen = False })

        SuggestionKept suggested ->
            ( rememberKeys [ ( suggested.startMeasure, suggested.endMeasure ) ] (withoutSuggestion suggested.position model)
            , Cmd.none
            , [ CreateSection (sectionBuilder session model suggested.name ( suggested.startMeasure, suggested.endMeasure )) ]
            )

        SuggestionEditPressed suggested ->
            ( { model | sectionForm = Just { editing = Nothing, suggestion = Just suggested.position, name = suggested.name, start = String.fromInt suggested.startMeasure, end = String.fromInt suggested.endMeasure, chosenKey = Nothing, error = Nothing } }, Cmd.none, [] )

        SuggestionDismissed suggested ->
            ( withoutSuggestion suggested.position model, Cmd.none, [] )

        AllSuggestionsKept ->
            keepAllSuggestions session model

        PieceKeyPickerToggled ->
            ( { model | pieceKeyPickerOpen = not model.pieceKeyPickerOpen }, Cmd.none, [] )

        PieceKeyChosen chosenKey ->
            let
                piece =
                    model.piece
            in
            ( { model | piece = { piece | chosenKey = chosenKey } }, Cmd.none, [ UpdatePiece { piece | chosenKey = chosenKey } ] )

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

        PlayModePressed ->
            startPlaying session model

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

        BadgeMsg badgeMsg ->
            ( model, Cmd.none, [ BadgeChanged badgeMsg ] )

        CursorPlaced box ->
            ( { model | cursorBox = Just box }, Cmd.none, [] )

        IdleTimeElapsed keyPresses ->
            case model.activity of
                Practicing practice ->
                    if practice.keyPresses == keyPresses then
                        ( { model | activity = Practicing { practice | engine = Engine.forgetWrongNotes practice.engine } }, Cmd.none, [] )

                    else
                        ( model, Cmd.none, [] )

                _ ->
                    ( model, Cmd.none, [] )

        ChordWindowElapsed now ->
            case model.activity of
                Practicing practice ->
                    let
                        engine =
                            Engine.expire now practice.engine
                    in
                    ( { model | activity = Practicing { practice | engine = engine }, correctMidis = Engine.playedMidis engine }, Cmd.none, [] )

                _ ->
                    ( model, Cmd.none, [] )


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
            selectRange session (rememberKeys [ ( min start measure, max start measure ) ] { model | rangePick = NotPicking, temporaryRange = Just ( min start measure, max start measure ), selectedSectionId = Nothing })

        Dividing ( start, end ) divisions ->
            if measure > start && measure <= end then
                ( { model | rangePick = Dividing ( start, end ) (toggle measure divisions) }, Cmd.none, [] )

            else
                ( model, Cmd.none, [] )

        NotPicking ->
            if isOutsideActiveRange session measure model then
                ( { model | sectionOffer = Just measure }, Cmd.none, [] )

            else
                case firstStepOfMeasure measure (activeSteps session model) of
                    Nothing ->
                        ( { model | sectionOffer = Nothing }, Cmd.none, [] )

                    Just step ->
                        moveTo session step { model | sectionOffer = Nothing }


isOutsideActiveRange : Session -> Int -> Model -> Bool
isOutsideActiveRange session measure model =
    case activeRange session model of
        Just ( first, last ) ->
            measure < first || measure > last

        Nothing ->
            False


{-| Selects the section the user chose after tapping a measure outside the active range, and moves the cursor to that measure.
-}
chooseOfferedSection : Session -> Maybe String -> Model -> ( Model, Cmd Msg, List Effect )
chooseOfferedSection session sectionId model =
    let
        ( selected, cmd, effects ) =
            update session (SectionSelected sectionId) model

        cursor =
            model.sectionOffer
                |> Maybe.andThen (\measure -> firstStepOfMeasure measure (activeSteps session selected))
                |> Maybe.map .index
                |> Maybe.withDefault selected.cursor
    in
    ( { selected | cursor = cursor }, cmd, effects )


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

        Playing _ ->
            ( model, Cmd.none, [] )

        _ ->
            ( { model | cursor = step.index }, Cmd.none, [] )


toggle : Int -> List Int -> List Int
toggle value values =
    if List.member value values then
        List.filter ((/=) value) values

    else
        value :: values


finishDivision : Session -> Model -> ( Model, Cmd Msg, List Effect )
finishDivision session model =
    case model.rangePick of
        Dividing ( start, end ) divisions ->
            let
                parts =
                    Section.divide start end divisions
            in
            ( rememberKeys parts { model | rangePick = NotPicking, sectionsOpen = True }
            , Cmd.none
            , if List.length parts > 1 then
                [ CreateSections (List.map (\( first, last ) -> sectionBuilder session model (Section.rangeName first last) ( first, last )) parts) ]

              else
                []
            )

        _ ->
            ( model, Cmd.none, [] )


{-| Builds a section of this piece over a range of measures, given the id it is to have.
-}
sectionBuilder : Session -> Model -> String -> ( Int, Int ) -> (String -> Section)
sectionBuilder session model name ( start, end ) =
    \id -> { id = id, pieceId = model.piece.id, name = name, startMeasure = start, endMeasure = end, chosenKey = Nothing, createdAt = session.now, updatedAt = session.now }



-- SUGGESTIONS


suggest : Model -> Model
suggest model =
    case model.score of
        Loaded info ->
            case SectionSuggestions.workOut info.measures info.steps of
                [] ->
                    { model | suggestions = NoneFound }

                found ->
                    rememberKeys (List.map (\suggested -> ( suggested.startMeasure, suggested.endMeasure )) found) { model | suggestions = Listed found }

        _ ->
            model


withoutSuggestion : Int -> Model -> Model
withoutSuggestion position model =
    case model.suggestions of
        Listed listed ->
            case List.filter (\suggested -> suggested.position /= position) listed of
                [] ->
                    { model | suggestions = NotSuggested }

                remaining ->
                    { model | suggestions = Listed remaining }

        _ ->
            model


keepAllSuggestions : Session -> Model -> ( Model, Cmd Msg, List Effect )
keepAllSuggestions session model =
    case model.suggestions of
        Listed listed ->
            ( { model | suggestions = NotSuggested }
            , Cmd.none
            , [ CreateSections (List.map (\suggested -> sectionBuilder session model suggested.name ( suggested.startMeasure, suggested.endMeasure )) listed) ]
            )

        _ ->
            ( model, Cmd.none, [] )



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

        options =
            { hands = model.hands, tempoPercent = model.tempoPercent }

        remaining =
            List.filter (\step -> step.index >= start) steps

        schedule =
            Schedule.build options remaining
    in
    if List.isEmpty schedule then
        ( model, Cmd.none, [] )

    else
        let
            clicks =
                if model.metronome then
                    Schedule.clicks options remaining

                else
                    []
        in
        ( { model | activity = Listening, cursor = start }, Outgoing.startPlayback session.data.settings.soundOutput model.loop schedule clicks, [] )


{-| Has the metronome while practicing, or the playback while listening, follow a change of tempo or metronome.
-}
restartSounds : Session -> Model -> ( Model, Cmd Msg, List Effect )
restartSounds session model =
    case model.activity of
        Practicing _ ->
            ( model, practiceClicks session model, [] )

        _ ->
            restartIfListening session model


restartIfListening : Session -> Model -> ( Model, Cmd Msg, List Effect )
restartIfListening session model =
    case model.activity of
        Listening ->
            startListening session model.cursor model

        _ ->
            ( model, Cmd.none, [] )


onPlaybackStarted : Float -> Model -> Model
onPlaybackStarted originMs model =
    case model.activity of
        Playing run ->
            { model | activity = Playing (PiecePlay.withOrigin originMs run) }

        _ ->
            model


onPlaybackPosition : Int -> Model -> Model
onPlaybackPosition index model =
    case model.activity of
        Listening ->
            { model | cursor = index }

        Playing run ->
            let
                reached =
                    PiecePlay.reach index run
            in
            { model | activity = Playing reached, cursor = PiecePlay.cursorIndex reached |> Maybe.withDefault model.cursor }

        _ ->
            model


onPlaybackEnded : Session -> Model -> ( Model, Cmd Msg, List Effect )
onPlaybackEnded session model =
    case model.activity of
        Listening ->
            ( { model | activity = Idle, cursor = rangeStartIndex session model }, Cmd.none, [] )

        Playing run ->
            finishPlaying session run model

        _ ->
            ( model, Cmd.none, [] )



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
        ( { model | activity = Practicing { engine = engine, startedAt = session.now, keyPresses = 0 }, cursor = cursorFor engine model.cursor, correctMidis = [], wrongMidi = Nothing }, practiceClicks session model, [] )


{-| Starts the metronome at the practiced range's tempo when it is on, and otherwise stops any playback.
-}
practiceClicks : Session -> Model -> Cmd Msg
practiceClicks session model =
    if model.metronome then
        Timing.beat { hands = model.hands, tempoPercent = model.tempoPercent } (activeSteps session model)
            |> Maybe.map Outgoing.startMetronome
            |> Maybe.withDefault Outgoing.stopPlayback

    else
        Outgoing.stopPlayback


{-| Handles a key pressed on the instrument or the on-screen keyboard.
-}
onNoteOn : Session -> Timing -> Int -> Model -> ( Model, Cmd Msg, List Effect )
onNoteOn session timing midi model =
    case model.activity of
        Practicing practice ->
            let
                ( engine, event ) =
                    Engine.noteOn timing midi practice.engine

                keyPresses =
                    practice.keyPresses + 1

                ( applied, cmd, effects ) =
                    applyEvent session midi event { model | activity = Practicing { practice | engine = engine, keyPresses = keyPresses } } practice.startedAt
            in
            ( applied
            , Cmd.batch [ cmd, Process.sleep hintIdleMillis |> Task.perform (\_ -> IdleTimeElapsed keyPresses) ]
            , effects
            )

        Playing run ->
            ( { model | activity = Playing (PiecePlay.strike timing midi run) }, ownSoundFor session midi, [] )

        _ ->
            ( model, Cmd.none, [] )


{-| Handles a key let go on the instrument or the on-screen keyboard.
-}
onNoteOff : Timing -> Int -> Model -> ( Model, Cmd Msg, List Effect )
onNoteOff timing midi model =
    case model.activity of
        Practicing practice ->
            ( { model | activity = Practicing { practice | engine = Engine.noteOff timing midi practice.engine } }, expireChordLater timing, [] )

        _ ->
            ( model, Cmd.none, [] )


{-| Checks again once the chord window has passed after a key is let go, so that the key loses its
mark if the rest of the chord has not been played by then.
-}
expireChordLater : Timing -> Cmd Msg
expireChordLater timing =
    case timing of
        Timed _ ->
            Process.sleep (toFloat (Engine.chordWindowMillis + 20))
                |> Task.andThen (\_ -> Time.now)
                |> Task.perform ChordWindowElapsed

        Untimed ->
            Cmd.none


applyEvent : Session -> Int -> Engine.Event -> Model -> Time.Posix -> ( Model, Cmd Msg, List Effect )
applyEvent session midi event model startedAt =
    let
        ownSound =
            ownSoundFor session midi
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

        ( Engine.Ignored, Practicing _ ) ->
            ( model, ownSound, [] )

        ( Engine.Finished summary, Practicing _ ) ->
            let
                durationMs =
                    Time.posixToMillis session.now - Time.posixToMillis startedAt

                lastPassed =
                    activeSteps session model |> List.reverse |> List.take 1
            in
            ( { model | activity = Summary summary durationMs, correctMidis = [], wrongMidi = Nothing }
            , Cmd.batch [ ownSound, accompaniment session model lastPassed, Outgoing.stopPlayback ]
            , recordAttempt model summary durationMs startedAt
            )

        _ ->
            ( model, Cmd.none, [] )


{-| Sounds a key the user struck, when they have chosen to hear their own notes.
-}
ownSoundFor : Session -> Int -> Cmd Msg
ownSoundFor session midi =
    if session.data.settings.hearOwnNotes then
        Outgoing.playNotes session.data.settings.soundOutput [ ScheduledNote midi 0.6 ]

    else
        Cmd.none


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
    attemptEffect model
        (\sectionId id ->
            { id = id
            , pieceId = model.piece.id
            , sectionId = sectionId
            , mode = PracticeMode
            , hands = summary.hands
            , tempoPercent = model.tempoPercent
            , accuracy = summary.accuracy
            , timing = Nothing
            , wrongNotes = summary.wrongCount
            , stepsPlayed = summary.stepsCompleted
            , startedAt = startedAt
            , durationMs = durationMs
            }
        )


{-| Records an attempt against the active section, if there is one, given a builder taking the section's id and the attempt's id.
-}
attemptEffect : Model -> (String -> String -> Attempt) -> List Effect
attemptEffect model build =
    case activeSectionId model of
        Nothing ->
            []

        Just sectionId ->
            [ RecordAttempt (build sectionId) ]



-- PLAYING


startPlaying : Session -> Model -> ( Model, Cmd Msg, List Effect )
startPlaying session model =
    let
        setup =
            { hands = model.hands, tempoPercent = model.tempoPercent, metronome = model.metronome, output = session.data.settings.soundOutput, now = session.now }
    in
    case PiecePlay.start setup (activeSteps session model) of
        Just ( run, cmd ) ->
            ( { model | activity = Playing run, cursor = rangeStartIndex session model, correctMidis = [], wrongMidi = Nothing }, cmd, [] )

        Nothing ->
            ( model, Cmd.none, [] )


finishPlaying : Session -> PiecePlay.Run -> Model -> ( Model, Cmd Msg, List Effect )
finishPlaying session run model =
    let
        summary =
            PiecePlay.finish run

        durationMs =
            Time.posixToMillis session.now - Time.posixToMillis (PiecePlay.startedAt run)
    in
    ( { model | activity = PlaySummary summary durationMs }
    , Cmd.none
    , attemptEffect model
        (\sectionId id ->
            { id = id
            , pieceId = model.piece.id
            , sectionId = sectionId
            , mode = PlayMode
            , hands = summary.hands
            , tempoPercent = model.tempoPercent
            , accuracy = summary.notes
            , timing = summary.timing
            , wrongNotes = summary.wrongCount
            , stepsPlayed = summary.stepsPlayed
            , startedAt = PiecePlay.startedAt run
            , durationMs = durationMs
            }
        )
    )


cursorFor : Engine -> Int -> Int
cursorFor engine fallback =
    Engine.currentStep engine |> Maybe.map .index |> Maybe.withDefault fallback



-- SECTION FORM


emptyForm : Int -> Int -> SectionForm
emptyForm start end =
    { editing = Nothing, suggestion = Nothing, name = "", start = String.fromInt start, end = String.fromInt end, chosenKey = Nothing, error = Nothing }


submitSectionForm : Session -> Model -> ( Model, Cmd Msg, List Effect )
submitSectionForm session model =
    case ( model.sectionForm, model.score ) of
        ( Just form, Loaded info ) ->
            case validateForm info form of
                Err error ->
                    ( { model | sectionForm = Just { form | error = Just error } }, Cmd.none, [] )

                Ok ( name, start, end ) ->
                    ( rememberKeys [ ( start, end ) ] ((form.suggestion |> Maybe.map withoutSuggestion |> Maybe.withDefault identity) { model | sectionForm = Nothing, temporaryRange = Nothing })
                    , Cmd.none
                    , [ saveSection session model form ( name, start, end ) ]
                    )

        _ ->
            ( model, Cmd.none, [] )


{-| Stores a new section, or the edited section with its new name and range.
-}
saveSection : Session -> Model -> SectionForm -> ( String, Int, Int ) -> Effect
saveSection session model form ( name, start, end ) =
    case form.editing of
        Just section ->
            UpdateSection { section | name = name, startMeasure = start, endMeasure = end, chosenKey = form.chosenKey, updatedAt = session.now }

        Nothing ->
            CreateSection (sectionBuilder session model name ( start, end ) >> (\section -> { section | chosenKey = form.chosenKey }))


validateForm : ScoreInfo -> SectionForm -> Result String ( String, Int, Int )
validateForm info form =
    case ( String.toInt (String.trim form.start), String.toInt (String.trim form.end) ) of
        ( Just start, Just end ) ->
            if start > end then
                Err "The start measure must not come after the end measure."

            else if start < info.firstMeasure || end > info.lastMeasure then
                Err ("Measures run from " ++ String.fromInt info.firstMeasure ++ " to " ++ String.fromInt info.lastMeasure ++ ".")

            else if String.isEmpty (String.trim form.name) then
                Ok ( Section.rangeName start end, start, end )

            else
                Ok ( String.trim form.name, start, end )

        _ ->
            Err "Start and end must be measure numbers."
