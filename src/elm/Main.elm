module Main exposing (main)

{-| The application: routing, the shared session, persistence of every change, and the wiring
between the bridges and the pages.
-}

import Assistant.Fill as Fill
import Assistant.Prompt as Prompt
import Assistant.Reply as Reply
import Assistant.Status exposing (Purpose(..), Status(..))
import Bridge.Incoming as Incoming
import Bridge.Outgoing as Outgoing
import Browser
import Browser.Events
import Browser.Navigation as Nav
import Bundle
import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Id
import Json.Decode as Decode
import Json.Encode as Encode
import Library.BuiltIn as BuiltIn
import Library.Declared exposing (Declared)
import Library.Facets as Facets
import Library.FileDetails as FileDetails
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section
import Library.Sort as Sort
import Midi
import Page.AppHeader as AppHeader
import Page.Collection
import Page.Exercise
import Page.ExerciseSamples
import Page.ExerciseSamplesView
import Page.ExerciseView
import Page.Home
import Page.Library
import Page.OwnPieces
import Page.Piece
import Page.PieceView
import Page.Preparing
import Page.Scales
import Page.ScalesExercise
import Page.ScalesExerciseView
import Page.ScalesSamples
import Page.ScalesSamplesView
import Page.ScalesView
import Page.Settings
import Page.SightReading
import Page.SightReadingView
import Ports
import Practice.Engine exposing (Timing(..))
import Process
import Progress.Attempt as Attempt
import Random
import Route exposing (LibraryQuery, ListView(..), Route(..))
import Scales
import Scales.Attempt as ScaleAttempt
import Scales.Notation as Notation
import Scales.Request
import Scales.Requirements as Requirements
import Scales.ScoreRun as ScoreRun
import Score.Measure as Measure
import Score.Step as Step
import Session exposing (Session)
import Set
import Settings exposing (Appearance(..))
import Settings.Assistant as Assistant
import SightReading
import SightReading.Exercise as Exercise
import SightReading.ExerciseAttempt as ExerciseAttempt
import SightReading.Indexing as Indexing
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import SightReading.Request as Request exposing (Request)
import Task
import Time
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge
import Ui.Outside as Outside
import Url exposing (Url)


main : Program Flags Model Msg
main =
    Browser.application
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        , onUrlRequest = LinkClicked
        , onUrlChange = UrlChanged
        }


type alias Flags =
    { seed : Int
    , now : Int
    , midiSupported : Bool
    , isDev : Bool
    }


type alias Model =
    { key : Nav.Key
    , isDev : Bool
    , route : Route
    , libraryQuery : LibraryQuery
    , session : Session
    , seed : Random.Seed
    , loaded : Bool
    , builtInsListed : Bool
    , notice : Maybe Notice
    , midiReported : Bool
    , instrumentBadge : InstrumentBadge.State
    , home : Page.Home.Model
    , library : Page.Library.Model
    , collection : Page.Collection.Model
    , settings : Page.Settings.Model
    , piece : Maybe Page.Piece.Model
    , pieceMode : Page.Piece.Mode
    , sightReading : Page.SightReading.Model
    , exerciseRequest : Maybe Request
    , exercise : Maybe Page.Exercise.Model
    , exerciseSamples : Page.ExerciseSamples.Model
    , scales : Page.Scales.Model
    , scalesSamples : Page.ScalesSamples.Model
    , scalesExercise : Maybe Page.ScalesExercise.Model
    , analysing : List Indexing.Indexing
    }


type Msg
    = LinkClicked Browser.UrlRequest
    | UrlChanged Url
    | BridgeEvent (Result Decode.Error Incoming.Event)
    | Tick Time.Posix
    | ZoneReceived Time.Zone
    | NoticeDismissed
    | NoticeExpired String
    | BadgeDismissed
    | HeaderMsg AppHeader.Msg
    | HomeMsg Page.Home.Msg
    | LibraryMsg Page.Library.Msg
    | CollectionMsg Page.Collection.Msg
    | SettingsMsg Page.Settings.Msg
    | PieceMsg Page.Piece.Msg
    | SightReadingMsg Page.SightReading.Msg
    | ExerciseMsg Page.Exercise.Msg
    | ExerciseSamplesMsg Page.ExerciseSamples.Msg
    | ScalesMsg Page.Scales.Msg
    | ScalesSamplesMsg Page.ScalesSamples.Msg
    | ScalesExerciseMsg Page.ScalesExercise.Msg
    | AnalysisContinued


init : Flags -> Url -> Nav.Key -> ( Model, Cmd Msg )
init flags url key =
    let
        route =
            Route.fromUrl url
    in
    ( { key = key
      , isDev = flags.isDev
      , route = route
      , libraryQuery = initialLibraryQuery route
      , session =
            { data = emptyData
            , midi = initialMidi flags.midiSupported
            , now = Time.millisToPosix flags.now
            , zone = Time.utc
            , heldKeys = []
            , assistantPassword = Nothing
            , assistant = Dict.empty
            , deviceAnalyses = Dict.empty
            , builtIns = []
            , collections = []
            , shippedAnalysed = Set.empty
            , builtInIndex = Session.NotRead
            , builtInGrades = Dict.empty
            , deviceGrades = Dict.empty
            }
      , seed = Random.initialSeed flags.seed
      , loaded = False
      , builtInsListed = False
      , notice = Nothing
      , midiReported = False
      , instrumentBadge = InstrumentBadge.closed
      , home = Page.Home.init
      , library = Page.Library.init
      , collection = Page.Collection.init ""
      , settings = Page.Settings.init
      , piece = Nothing
      , pieceMode = Page.Piece.Listen
      , sightReading = Page.SightReading.init
      , exerciseRequest = Nothing
      , exercise = Nothing
      , exerciseSamples = Page.ExerciseSamples.init
      , scales = Page.Scales.init
      , scalesSamples = Page.ScalesSamples.init
      , scalesExercise = Nothing
      , analysing = []
      }
    , Cmd.batch [ Outgoing.loadStorage, Outgoing.listBuiltIns, Task.perform ZoneReceived Time.here ]
    )


initialMidi : Bool -> Midi.State
initialMidi supported =
    let
        unavailable =
            Midi.unavailable
    in
    { unavailable | supported = supported }


emptyData : Bundle.Data
emptyData =
    { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = Nothing, settings = Settings.default }


subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ Ports.receive (Decode.decodeValue Incoming.decoder >> BridgeEvent)
        , Time.every 1000 Tick
        , model.piece |> Maybe.map (Page.Piece.subscriptions >> Sub.map PieceMsg) |> Maybe.withDefault Sub.none
        , Page.Home.subscriptions model.home |> Sub.map HomeMsg
        , Page.Library.subscriptions model.library |> Sub.map LibraryMsg
        , Page.Collection.subscriptions model.collection |> Sub.map CollectionMsg
        , if model.instrumentBadge.open then
            Sub.batch
                [ Browser.Events.onMouseDown (Outside.whenOutside "target" InstrumentBadge.elementId BadgeDismissed)
                , Browser.Events.onKeyDown (keyIs "Escape" BadgeDismissed)
                ]

          else
            Sub.none
        ]


keyIs : String -> Msg -> Decode.Decoder Msg
keyIs expected msg =
    Decode.field "key" Decode.string
        |> Decode.andThen
            (\key ->
                if key == expected then
                    Decode.succeed msg

                else
                    Decode.fail key
            )



-- UPDATE


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    let
        ( updated, cmd ) =
            updateWithoutExpiry msg model
    in
    ( updated, Cmd.batch [ cmd, expireNewInfo model.notice updated.notice ] )


updateWithoutExpiry : Msg -> Model -> ( Model, Cmd Msg )
updateWithoutExpiry msg model =
    case msg of
        LinkClicked (Browser.Internal url) ->
            ( model, Nav.pushUrl model.key (Url.toString url) )

        LinkClicked (Browser.External href) ->
            ( model, Nav.load href )

        UrlChanged url ->
            let
                route =
                    Route.fromUrl url
            in
            enterRoute route { model | piece = Nothing, exercise = Nothing, scalesExercise = Nothing, notice = noticeAfterRouteChange model.route route model.notice }

        BridgeEvent (Ok event) ->
            handleEvent event model

        BridgeEvent (Err error) ->
            ( { model | notice = problem ("Unexpected message from the bridge: " ++ Decode.errorToString error) }, Cmd.none )

        Tick now ->
            updateSession (\session -> { session | now = now }) model
                |> withExerciseCmd Page.Exercise.onTick
                |> andThen (withScalesExerciseCmd Page.ScalesExercise.onTick)

        ZoneReceived zone ->
            ( updateSession (\session -> { session | zone = zone }) model, Cmd.none )

        NoticeDismissed ->
            ( { model | notice = Nothing }, Cmd.none )

        NoticeExpired text ->
            ( { model | notice = model.notice |> Maybe.andThen (keepUnlessText text) }, Cmd.none )

        BadgeDismissed ->
            ( { model | instrumentBadge = InstrumentBadge.closed }, Cmd.none )

        HeaderMsg (AppHeader.SearchTyped search) ->
            searchTyped search model

        HeaderMsg (AppHeader.BadgeMsg badgeMsg) ->
            badgeChanged badgeMsg model

        HomeMsg homeMsg ->
            let
                ( home, cmd, effects ) =
                    Page.Home.update model.session.data.settings homeMsg model.home
            in
            List.foldl applyHomeEffect ( { model | home = home }, Cmd.map HomeMsg cmd ) effects

        LibraryMsg libraryMsg ->
            let
                ( library, cmd, effects ) =
                    Page.Library.update model.libraryQuery libraryMsg model.library
            in
            List.foldl applyLibraryEffect ( { model | library = library }, Cmd.map LibraryMsg cmd ) effects

        CollectionMsg collectionMsg ->
            case model.route of
                CollectionRoute id query ->
                    let
                        ( collection, cmd, effects ) =
                            Page.Collection.update query collectionMsg model.collection
                    in
                    List.foldl (applyCollectionEffect id) ( { model | collection = collection }, Cmd.map CollectionMsg cmd ) effects

                _ ->
                    ( model, Cmd.none )

        SettingsMsg settingsMsg ->
            let
                ( settings, cmd, effects ) =
                    Page.Settings.update model.session.data.settings settingsMsg model.settings
            in
            List.foldl applySettingsEffect ( { model | settings = settings }, Cmd.map SettingsMsg cmd ) effects

        PieceMsg pieceMsg ->
            withPiece (Page.Piece.update model.session pieceMsg) model

        SightReadingMsg sightReadingMsg ->
            let
                ( sightReading, cmd, effects ) =
                    Page.SightReading.update model.session sightReadingMsg model.sightReading
            in
            List.foldl applySightReadingEffect ( { model | sightReading = sightReading }, Cmd.map SightReadingMsg cmd ) effects

        ExerciseMsg exerciseMsg ->
            withExercise (Page.Exercise.update model.session exerciseMsg) model

        ExerciseSamplesMsg samplesMsg ->
            Page.ExerciseSamples.update model.session samplesMsg model.exerciseSamples
                |> Tuple.mapFirst (\samples -> { model | exerciseSamples = samples })

        ScalesMsg scalesMsg ->
            let
                ( scales, cmd, effects ) =
                    Page.Scales.update model.session scalesMsg model.scales
            in
            List.foldl applyScalesEffect ( { model | scales = scales }, Cmd.map ScalesMsg cmd ) effects

        ScalesSamplesMsg samplesMsg ->
            ( { model | scalesSamples = Page.ScalesSamples.update samplesMsg model.scalesSamples }, Cmd.none )

        ScalesExerciseMsg exerciseMsg ->
            withScalesExercise (Page.ScalesExercise.update model.session exerciseMsg) model

        AnalysisContinued ->
            continueAnalysis model


enterRoute : Route -> Model -> ( Model, Cmd Msg )
enterRoute route model =
    case ( route, isReady model ) of
        ( PieceRoute id, True ) ->
            case Session.findPiece id model.session |> Maybe.map (\piece -> ( piece, piece.edition )) of
                Just ( _, Just edition ) ->
                    ( { model | route = route }, Cmd.batch [ Outgoing.stopPlayback, Outgoing.loadBuiltIn edition id ] )

                Just ( piece, Nothing ) ->
                    openPiece piece { model | route = route }

                Nothing ->
                    ( { model | route = NotFoundRoute }, Cmd.none )

        ( LibraryRoute query, _ ) ->
            ( { model | route = route, libraryQuery = query }, Outgoing.stopPlayback )

        ( CollectionRoute id _, _ ) ->
            ( { model
                | route = route
                , collection =
                    if model.collection.id == id then
                        model.collection

                    else
                        Page.Collection.init id
              }
            , Outgoing.stopPlayback
            )

        ( ExerciseRoute, True ) ->
            case model.exerciseRequest of
                Just request ->
                    if Session.isPreparingExercises model.session && Request.choosesExercises request then
                        readBuiltInIndex { model | route = route, exercise = Nothing }
                            |> Tuple.mapSecond (\cmd -> Cmd.batch [ Outgoing.stopPlayback, cmd ])

                    else
                        openExercise request { model | route = route }

                Nothing ->
                    ( { model | route = SightReadingRoute }, Nav.replaceUrl model.key "/sight-reading" )

        ( SightReadingRoute, True ) ->
            readBuiltInIndex { model | route = route }
                |> Tuple.mapSecond (\cmd -> Cmd.batch [ Outgoing.stopPlayback, cmd ])

        ( ExerciseSamplesRoute, True ) ->
            if model.isDev then
                readBuiltInIndex { model | route = route }
                    |> andThen requestSampleExcerpts

            else
                ( { model | route = NotFoundRoute }, Cmd.none )

        ( ScalesExerciseRoute request, True ) ->
            openScalesExercise request { model | route = route }

        ( ScaleItemRoute itemId, True ) ->
            case Requirements.find itemId of
                Just item ->
                    ( { model | route = route, piece = Just (Page.Piece.withMode model.pieceMode (Page.Piece.initGenerated (Notation.piece (scalesLevel model) item))) }, Outgoing.stopPlayback )

                Nothing ->
                    ( { model | route = NotFoundRoute }, Cmd.none )

        ( ScalesSamplesRoute, _ ) ->
            if model.isDev then
                ( { model | route = route }, Outgoing.stopPlayback )

            else
                ( { model | route = NotFoundRoute }, Cmd.none )

        _ ->
            ( { model | route = route }, Outgoing.stopPlayback )


{-| The query a route shows the Library with, or nothing chosen for any other route.
-}
initialLibraryQuery : Route -> LibraryQuery
initialLibraryQuery route =
    case route of
        LibraryRoute query ->
            query

        _ ->
            Route.defaultQuery


{-| Shows what was typed in the header's search in the Library.
Typed on the Library, it replaces the current history entry; typed elsewhere, it opens the Library with the last query and the new search.
-}
searchTyped : String -> Model -> ( Model, Cmd Msg )
searchTyped search model =
    let
        withSearch query =
            let
                selection =
                    query.selection
            in
            { query | selection = { selection | search = search } }
    in
    case model.route of
        LibraryRoute query ->
            ( model, navigateLibrary model.key Page.Library.Replace (withSearch query) )

        _ ->
            ( { model | libraryQuery = withSearch model.libraryQuery }, navigateLibrary model.key Page.Library.Push (withSearch model.libraryQuery) )


navigateLibrary : Nav.Key -> Page.Library.History -> LibraryQuery -> Cmd msg
navigateLibrary key history query =
    case history of
        Page.Library.Push ->
            Nav.pushUrl key (Route.toPath (LibraryRoute query))

        Page.Library.Replace ->
            Nav.replaceUrl key (Route.toPath (LibraryRoute query))


{-| The user's scales level, or Initial before they have chosen one.
-}
scalesLevel : Model -> Int
scalesLevel model =
    model.session.data.scales |> Maybe.map .level |> Maybe.withDefault 0


requestSampleExcerpts : Model -> ( Model, Cmd Msg )
requestSampleExcerpts model =
    Page.ExerciseSamples.requestExcerpts model.session model.exerciseSamples
        |> Tuple.mapFirst (\samples -> { model | exerciseSamples = samples })


{-| Whether both the stored data and the list of built-in pieces have arrived.
-}
isReady : Model -> Bool
isReady model =
    model.loaded && model.builtInsListed


{-| Opens the route, has the instrument listen, and starts analysing pieces once the app is ready.
-}
startWhenReady : Model -> ( Model, Cmd Msg )
startWhenReady model =
    if isReady model then
        let
            ( entered, cmd ) =
                enterRoute model.route model
        in
        ( entered, Cmd.batch [ cmd, syncInput entered, extractUnanalysed entered ] )

    else
        ( model, Cmd.none )


{-| Shows a piece whose MusicXML is at hand, marking it as just opened.
-}
openPiece : Piece -> Model -> ( Model, Cmd Msg )
openPiece piece model =
    let
        touched =
            { piece | lastOpenedAt = model.session.now }
    in
    storePiece touched { model | piece = Just (Page.Piece.withMode model.pieceMode (Page.Piece.init touched)) }


{-| Shows a built-in piece once its MusicXML has been loaded, if the user is still waiting for it.
-}
builtInLoaded : String -> String -> Model -> ( Model, Cmd Msg )
builtInLoaded pieceId musicXml model =
    case ( model.route == PieceRoute pieceId, model.piece, Session.findPiece pieceId model.session ) of
        ( True, Nothing, Just piece ) ->
            openPiece { piece | musicXml = musicXml } model

        _ ->
            ( model, Cmd.none )


{-| Starts the exercise screen for a request, with a seed of its own for choosing exercises and their ids.
-}
openExercise : Request -> Model -> ( Model, Cmd Msg )
openExercise request model =
    let
        ( exercise, cmd, seed ) =
            Page.Exercise.init model.session model.seed request
    in
    ( { model | exercise = Just exercise, seed = seed }, Cmd.batch [ Outgoing.stopPlayback, Cmd.map ExerciseMsg cmd ] )


{-| Runs an exercise page update and applies the effects it asks for.
-}
withExercise : (Page.Exercise.Model -> ( Page.Exercise.Model, Cmd Page.Exercise.Msg, List Page.Exercise.Effect )) -> Model -> ( Model, Cmd Msg )
withExercise step model =
    case model.exercise of
        Nothing ->
            ( model, Cmd.none )

        Just exerciseModel ->
            let
                ( updated, cmd, effects ) =
                    step exerciseModel
            in
            List.foldl applyExerciseEffect ( { model | exercise = Just updated }, Cmd.map ExerciseMsg cmd ) effects


withExerciseCmd : (Session -> Page.Exercise.Model -> ( Page.Exercise.Model, Cmd Page.Exercise.Msg )) -> Model -> ( Model, Cmd Msg )
withExerciseCmd step model =
    withExercise (step model.session >> (\( updated, cmd ) -> ( updated, cmd, [] ))) model


mapExercise : (Page.Exercise.Model -> Page.Exercise.Model) -> Model -> Model
mapExercise change model =
    { model | exercise = Maybe.map change model.exercise }


{-| Starts the scales exercise screen for a request, with the seed it needs for choosing a level check's items.
-}
openScalesExercise : Scales.Request.Request -> Model -> ( Model, Cmd Msg )
openScalesExercise request model =
    let
        ( exercise, cmd, seed ) =
            Page.ScalesExercise.init model.session model.seed request
    in
    ( { model | scalesExercise = Just exercise, seed = seed }, Cmd.batch [ Outgoing.stopPlayback, Cmd.map ScalesExerciseMsg cmd ] )


{-| Runs a scales exercise page update and applies the effects it asks for.
-}
withScalesExercise : (Page.ScalesExercise.Model -> ( Page.ScalesExercise.Model, Cmd Page.ScalesExercise.Msg, List Page.ScalesExercise.Effect )) -> Model -> ( Model, Cmd Msg )
withScalesExercise step model =
    case model.scalesExercise of
        Nothing ->
            ( model, Cmd.none )

        Just exerciseModel ->
            let
                ( updated, cmd, effects ) =
                    step exerciseModel
            in
            List.foldl applyScalesExerciseEffect ( { model | scalesExercise = Just updated }, Cmd.map ScalesExerciseMsg cmd ) effects


withScalesExerciseCmd : (Session -> Page.ScalesExercise.Model -> ( Page.ScalesExercise.Model, Cmd Page.ScalesExercise.Msg )) -> Model -> ( Model, Cmd Msg )
withScalesExerciseCmd step model =
    withScalesExercise (step model.session >> (\( updated, cmd ) -> ( updated, cmd, [] ))) model


mapScalesExercise : (Page.ScalesExercise.Model -> Page.ScalesExercise.Model) -> Model -> Model
mapScalesExercise change model =
    { model | scalesExercise = Maybe.map change model.scalesExercise }


{-| Runs a page update and applies the effects it asks for.
-}
withPiece : (Page.Piece.Model -> ( Page.Piece.Model, Cmd Page.Piece.Msg, List Page.Piece.Effect )) -> Model -> ( Model, Cmd Msg )
withPiece step model =
    case model.piece of
        Nothing ->
            ( model, Cmd.none )

        Just pieceModel ->
            let
                ( updated, cmd, effects ) =
                    step pieceModel
            in
            List.foldl applyPieceEffect ( { model | piece = Just updated }, Cmd.map PieceMsg cmd ) effects



-- EFFECTS


applyCollectionEffect : String -> Page.Collection.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyCollectionEffect id (Page.Collection.Navigate query) ( model, cmd ) =
    ( model, Cmd.batch [ cmd, Nav.pushUrl model.key (Route.toPath (CollectionRoute id query)) ] )


applyLibraryEffect : Page.Library.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyLibraryEffect effect ( model, cmd ) =
    case effect of
        Page.Library.Navigate query history ->
            ( model, Cmd.batch [ cmd, navigateLibrary model.key history query ] )

        Page.Library.OwnPieceEffect ownEffect ->
            applyOwnPieceEffect ownEffect ( model, cmd )


applyHomeEffect : Page.Home.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyHomeEffect effect ( model, cmd ) =
    case effect of
        Page.Home.SaveSettings settings ->
            saveSettings settings model |> Tuple.mapSecond (\saved -> Cmd.batch [ cmd, saved ])

        Page.Home.OwnPieceEffect ownEffect ->
            applyOwnPieceEffect ownEffect ( model, cmd )


applyOwnPieceEffect : Page.OwnPieces.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyOwnPieceEffect effect ( model, cmd ) =
    case effect of
        Page.OwnPieces.EditDetails id details ->
            case findPiece id model of
                Just piece ->
                    savePiece (Piece.setDetails details piece) ( setAssistantStatus id Nothing model, cmd )

                Nothing ->
                    ( model, cmd )

        Page.OwnPieces.AskAssistant purpose id ->
            askAbout purpose id model |> Tuple.mapSecond (\asked -> Cmd.batch [ cmd, asked ])

        Page.OwnPieces.DismissProposals id ->
            case Session.assistantStatus id model.session of
                Just (Proposed _) ->
                    ( setAssistantStatus id Nothing model, cmd )

                _ ->
                    ( model, cmd )

        Page.OwnPieces.DeletePiece id ->
            deletePiece id ( model, cmd )


savePiece : Piece -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
savePiece piece ( model, cmd ) =
    storePiece piece model |> Tuple.mapSecond (\stored -> Cmd.batch [ cmd, stored ])


{-| Keeps a change to a piece. For a built-in piece, only the user's choices are kept.
-}
storePiece : Piece -> Model -> ( Model, Cmd Msg )
storePiece piece model =
    case BuiltIn.choiceOf piece of
        Just choice ->
            ( updateData (\data -> { data | builtInChoices = choice :: List.filter (\kept -> kept.id /= choice.id) data.builtInChoices }) model
            , Outgoing.putRecord Outgoing.BuiltInChoices (BuiltIn.encodeChoice choice)
            )

        Nothing ->
            ( replacePiece piece model, Outgoing.putRecord Outgoing.Pieces (Piece.encode piece) )


deletePiece : String -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
deletePiece id ( model, cmd ) =
    let
        data =
            model.session.data

        sectionIds =
            List.filter (\section -> section.pieceId == id) data.sections |> List.map .id

        attemptIds =
            List.filter (\attempt -> attempt.pieceId == id) data.attempts |> List.map .id
    in
    ( updateData
        (\_ ->
            { data
                | pieces = List.filter (\piece -> piece.id /= id) data.pieces
                , sections = List.filter (\section -> section.pieceId /= id) data.sections
                , attempts = List.filter (\attempt -> attempt.pieceId /= id) data.attempts
            }
        )
        (setAssistantStatus id Nothing model |> updateSession (Session.removeDeviceAnalysis id))
    , Cmd.batch [ cmd, Outgoing.deleteRecords Outgoing.Pieces [ id ], Outgoing.deleteRecords Outgoing.Sections sectionIds, Outgoing.deleteRecords Outgoing.Attempts attemptIds, Outgoing.deleteRecords Outgoing.Analyses [ id ] ]
    )


applySettingsEffect : Page.Settings.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applySettingsEffect effect ( model, cmd ) =
    case effect of
        Page.Settings.SaveSettings settings ->
            saveSettings settings model |> Tuple.mapSecond (\saved -> Cmd.batch [ cmd, saved ])

        Page.Settings.ChooseInput device ->
            chooseInput device model |> Tuple.mapSecond (\chosen -> Cmd.batch [ cmd, chosen ])

        Page.Settings.ExportData ->
            ( model
            , Cmd.batch
                [ cmd
                , Outgoing.downloadFile ("piopiano-" ++ Format.date model.session.zone model.session.now ++ ".json")
                    (Encode.encode 2 (Bundle.encode { exportedAt = model.session.now, data = model.session.data }))
                ]
            )

        Page.Settings.ClearData ->
            ( updateData (\_ -> emptyData) { model | piece = Nothing, notice = info "All data deleted." }
                |> updateSession (\session -> Session.setDeviceAnalyses Dict.empty { session | assistantPassword = Nothing, assistant = Dict.empty })
            , Cmd.batch [ cmd, Outgoing.clearStorage ]
            )

        Page.Settings.SaveAssistantPassword password ->
            ( updateSession (\session -> { session | assistantPassword = password }) model, Cmd.batch [ cmd, Outgoing.putAssistantPassword password ] )

        Page.Settings.CheckAssistantConnection ->
            let
                assistant =
                    model.session.data.settings.assistant
            in
            if assistant.enabled then
                ( model, Cmd.batch [ cmd, Outgoing.listAssistantModels assistant (Maybe.withDefault "" model.session.assistantPassword) ] )

            else
                ( model, cmd )


applySightReadingEffect : Page.SightReading.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applySightReadingEffect effect ( model, cmd ) =
    case effect of
        Page.SightReading.BeginExercises request ->
            ( { model | exerciseRequest = Just request }, Cmd.batch [ cmd, Nav.pushUrl model.key "/sight-reading/exercise" ] )

        Page.SightReading.SaveSightReading sightReading ->
            ( updateData (\data -> { data | sightReading = Just sightReading }) model
            , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.SightReadingStore (SightReading.encode sightReading) ]
            )

        Page.SightReading.BadgeChanged badgeMsg ->
            badgeChanged badgeMsg model |> Tuple.mapSecond (\changed -> Cmd.batch [ cmd, changed ])


applyPieceEffect : Page.Piece.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyPieceEffect effect ( model, cmd ) =
    case effect of
        Page.Piece.RecordAttempt build ->
            let
                ( id, seeded ) =
                    freshId model

                attempt =
                    build id
            in
            ( updateData (\data -> { data | attempts = attempt :: data.attempts }) seeded, Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Attempts (Attempt.encode attempt) ] )

        Page.Piece.CreateSection build ->
            let
                ( id, ( created, createdCmd ) ) =
                    createSection build ( model, cmd )
            in
            ( mapPiece (\pieceModel -> { pieceModel | selectedSectionId = Just id }) created, createdCmd )

        Page.Piece.CreateSections builds ->
            List.foldl (\build -> createSection build >> Tuple.second) ( model, cmd ) builds

        Page.Piece.UpdateSection section ->
            ( updateData (\data -> { data | sections = List.map (replaceIf section) data.sections }) model, Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Sections (Section.encode section) ] )

        Page.Piece.UpdatePiece piece ->
            savePiece piece ( model, cmd )

        Page.Piece.DeleteSection sectionId ->
            let
                attemptIds =
                    List.filter (\attempt -> attempt.sectionId == sectionId) model.session.data.attempts |> List.map .id
            in
            ( updateData (\data -> { data | sections = List.filter (\section -> section.id /= sectionId) data.sections, attempts = List.filter (\attempt -> attempt.sectionId /= sectionId) data.attempts }) model
            , Cmd.batch [ cmd, Outgoing.deleteRecords Outgoing.Sections [ sectionId ], Outgoing.deleteRecords Outgoing.Attempts attemptIds ]
            )

        Page.Piece.KeyPressed midi ->
            let
                ( pressed, pressedCmd ) =
                    keyPressed Untimed midi model
            in
            ( pressed, Cmd.batch [ cmd, pressedCmd ] )

        Page.Piece.KeyReleased midi ->
            let
                ( released, releasedCmd ) =
                    keyReleased Untimed midi model
            in
            ( released, Cmd.batch [ cmd, releasedCmd ] )

        Page.Piece.BadgeChanged badgeMsg ->
            badgeChanged badgeMsg model |> Tuple.mapSecond (\changed -> Cmd.batch [ cmd, changed ])

        Page.Piece.ModeRemembered mode ->
            ( { model | pieceMode = mode }, cmd )

        Page.Piece.WholeRunFinished build ->
            recordScoreRun build ( model, cmd )


{-| Records a run through a scale's or arpeggio's whole score as having played it through from the score.
-}
recordScoreRun : (String -> Attempt.Attempt) -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
recordScoreRun build ( model, cmd ) =
    case model.route of
        ScaleItemRoute itemId ->
            let
                ( id, seeded ) =
                    freshId model
            in
            case Requirements.find itemId |> Maybe.andThen (\item -> ScoreRun.toAttempt (scalesLevel model) item (build id)) of
                Just attempt ->
                    recordScaleAttempt attempt ( seeded, cmd )

                Nothing ->
                    ( model, cmd )

        _ ->
            ( model, cmd )


applyExerciseEffect : Page.Exercise.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyExerciseEffect effect ( model, cmd ) =
    case effect of
        Page.Exercise.RecordExercise exercise ->
            ( updateData (\data -> { data | exercises = exercise :: data.exercises }) model
            , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Exercises (Exercise.encode exercise) ]
            )

        Page.Exercise.RecordExerciseAttempt build ->
            let
                ( id, seeded ) =
                    freshId model

                attempt =
                    build id
            in
            ( updateData (\data -> { data | exerciseAttempts = attempt :: data.exerciseAttempts }) seeded
            , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.ExerciseAttempts (ExerciseAttempt.encode attempt) ]
            )

        Page.Exercise.SaveSightReading sightReading ->
            applySightReadingEffect (Page.SightReading.SaveSightReading sightReading) ( model, cmd )

        Page.Exercise.OpenPiece pieceId ->
            ( { model | exerciseRequest = Nothing }, Cmd.batch [ cmd, Nav.pushUrl model.key ("/piece/" ++ pieceId) ] )

        Page.Exercise.Finished ->
            ( { model | exerciseRequest = Nothing }, Cmd.batch [ cmd, Nav.pushUrl model.key "/sight-reading" ] )


applyScalesEffect : Page.Scales.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyScalesEffect effect ( model, cmd ) =
    case effect of
        Page.Scales.SaveScales scales ->
            saveScales scales ( model, cmd )

        Page.Scales.BadgeChanged badgeMsg ->
            badgeChanged badgeMsg model |> Tuple.mapSecond (\changed -> Cmd.batch [ cmd, changed ])


applyScalesExerciseEffect : Page.ScalesExercise.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyScalesExerciseEffect effect ( model, cmd ) =
    case effect of
        Page.ScalesExercise.RecordScaleAttempt build ->
            let
                ( id, seeded ) =
                    freshId model
            in
            recordScaleAttempt (build id) ( seeded, cmd )

        Page.ScalesExercise.SaveScales scales ->
            saveScales scales ( model, cmd )

        Page.ScalesExercise.OpenItem itemId ->
            ( model, Cmd.batch [ cmd, Nav.pushUrl model.key (Route.toPath (ScaleItemRoute itemId)) ] )

        Page.ScalesExercise.Finished ->
            ( model, Cmd.batch [ cmd, Nav.pushUrl model.key (Route.toPath ScalesRoute) ] )


recordScaleAttempt : ScaleAttempt.Attempt -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
recordScaleAttempt attempt ( model, cmd ) =
    ( updateData (\data -> { data | scaleAttempts = attempt :: data.scaleAttempts }) model
    , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.ScaleAttempts (ScaleAttempt.encode attempt) ]
    )


saveScales : Scales.Scales -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
saveScales scales ( model, cmd ) =
    ( updateData (\data -> { data | scales = Just scales }) model
    , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.ScalesStore (Scales.encode scales) ]
    )


{-| Stores a new section without changing which section is selected, and returns the section's id.
-}
createSection : (String -> Section.Section) -> ( Model, Cmd Msg ) -> ( String, ( Model, Cmd Msg ) )
createSection build ( model, cmd ) =
    let
        ( id, seeded ) =
            freshId model

        section =
            build id
    in
    ( id
    , ( updateData (\data -> { data | sections = section :: data.sections }) seeded, Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Sections (Section.encode section) ] )
    )



-- BRIDGE EVENTS


handleEvent : Incoming.Event -> Model -> ( Model, Cmd Msg )
handleEvent event model =
    case event of
        Incoming.StorageLoaded loaded ->
            let
                data =
                    { pieces = loaded.pieces, builtInChoices = loaded.builtInChoices, sections = loaded.sections, attempts = loaded.attempts, exercises = loaded.exercises, exerciseAttempts = loaded.exerciseAttempts, scaleAttempts = loaded.scaleAttempts, sightReading = loaded.sightReading, scales = loaded.scales, settings = Maybe.withDefault Settings.default loaded.settings }
            in
            startWhenReady (updateData (\_ -> data) { model | loaded = True } |> updateSession (\session -> Session.setDeviceAnalyses (byPieceId loaded.analyses) { session | assistantPassword = loaded.assistantPassword }))

        Incoming.StorageFailed message ->
            ( { model | notice = problem ("Storage problem: " ++ message) }, Cmd.none )

        Incoming.BuiltInsListed entries collections shipped ->
            startWhenReady (updateSession (builtInsListed entries shipped >> (\session -> { session | collections = collections })) { model | builtInsListed = True })

        Incoming.BuiltInIndexRead shipped ->
            if shipped.analyserVersion == PieceIndex.version then
                builtInIndexSettled (Session.Read shipped.index) model

            else
                builtInIndexSettled Session.Unreadable model

        Incoming.BuiltInIndexFailed ->
            builtInIndexSettled Session.Unreadable model

        Incoming.BuiltInsListFailed reason ->
            startWhenReady { model | builtInsListed = True, notice = problem ("The built-in pieces could not be listed: " ++ reason) }

        Incoming.BuiltInLoaded pieceId musicXml ->
            builtInLoaded pieceId musicXml model

        Incoming.BuiltInLoadFailed pieceId reason ->
            if model.route == PieceRoute pieceId then
                ( { model | route = NotFoundRoute, notice = problem ("This built-in piece could not be loaded: " ++ reason) }, Cmd.none )

            else
                ( model, Cmd.none )

        Incoming.MidiChanged midi ->
            midiChanged midi model

        Incoming.MidiNoteOn midi at ->
            keyPressed (Timed at) midi model

        Incoming.MidiNoteOff midi at ->
            keyReleased (Timed at) midi model

        Incoming.PlaybackStarted originMs ->
            ( mapPiece (Page.Piece.onPlaybackStarted originMs) model |> mapExercise (Page.Exercise.onPlaybackStarted originMs) |> mapScalesExercise (Page.ScalesExercise.onPlaybackStarted originMs), Cmd.none )

        Incoming.PlaybackPosition index ->
            ( mapPiece (Page.Piece.onPlaybackPosition index) model |> mapExercise (Page.Exercise.onPlaybackPosition index) |> mapScalesExercise (Page.ScalesExercise.onPlaybackPosition index), Cmd.none )

        Incoming.PlaybackEnded ->
            withPiece (Page.Piece.onPlaybackEnded model.session) model
                |> andThen (\ended -> withExercise (Page.Exercise.onPlaybackEnded ended.session) ended)
                |> andThen (\ended -> withScalesExercise (Page.ScalesExercise.onPlaybackEnded ended.session) ended)

        Incoming.ExcerptBuilt requestId musicXml ->
            ( mapExercise (Page.Exercise.onExcerptBuilt requestId musicXml) { model | exerciseSamples = Page.ExerciseSamples.onExcerptBuilt requestId musicXml model.exerciseSamples }, Cmd.none )

        Incoming.ExcerptFailed requestId ->
            withExerciseCmd (\session -> Page.Exercise.onExcerptFailed session requestId) { model | exerciseSamples = Page.ExerciseSamples.onExcerptFailed requestId model.exerciseSamples }

        Incoming.ScoresPicked scores ->
            addPieces scores model

        Incoming.FileRejected { name, reason } ->
            ( { model | notice = problem ("Could not add " ++ name ++ ": " ++ reason) }, Cmd.none )

        Incoming.BundlePicked text ->
            importBundle text model

        Incoming.ScoreExtracted extracted ->
            scoreExtracted extracted.pieceId extracted.measures extracted.steps model

        Incoming.ScoreExtractFailed pieceId ->
            -- A piece whose steps cannot be read counts as analysed, with no candidates, until the next launch.
            ( updateSession (Session.putDeviceAnalysis (PieceIndex.withoutExcerpts pieceId PieceIndex.version)) model, Cmd.none )

        Incoming.DeclarationsRead id declared ->
            declarationsRead id declared model

        Incoming.ConnectionChecked connection ->
            ( { model | settings = Page.Settings.connectionChecked connection model.settings }, Cmd.none )

        Incoming.AssistantReplied id content ->
            assistantReplied id content model

        Incoming.AssistantFailed id ->
            assistantFailed id model



-- INSTRUMENT


badgeChanged : InstrumentBadge.Msg -> Model -> ( Model, Cmd Msg )
badgeChanged msg model =
    case msg of
        InstrumentBadge.Toggled ->
            ( { model | instrumentBadge = InstrumentBadge.toggle model.instrumentBadge }, Cmd.none )

        InstrumentBadge.FocusLeft ->
            ( { model | instrumentBadge = InstrumentBadge.closed }, Cmd.none )

        InstrumentBadge.Chosen device ->
            chooseInput device { model | instrumentBadge = InstrumentBadge.closed }


{-| Makes an input the user's first preference and starts listening to it.
-}
chooseInput : Midi.Device -> Model -> ( Model, Cmd Msg )
chooseInput device model =
    saveSettings (Settings.preferInput device.name model.session.data.settings) model


saveSettings : Settings.Settings -> Model -> ( Model, Cmd Msg )
saveSettings settings model =
    let
        saved =
            updateData (\data -> { data | settings = settings }) model
    in
    ( saved, Cmd.batch [ Outgoing.putRecord Outgoing.SettingsStore (Settings.encode settings), syncInput saved ] )


{-| Tells the MIDI bridge to listen to the preferred input, if it is not already.
-}
syncInput : Model -> Cmd Msg
syncInput model =
    let
        preferred =
            Midi.preferredInput model.session.data.settings.preferredInputs model.session.midi |> Maybe.map .id
    in
    if preferred /= model.session.midi.activeInputId then
        Outgoing.selectMidiInput preferred

    else
        Cmd.none


{-| Records the new state of the MIDI devices, switches to a preferred input that has just been
connected, and has the instrument badge point out any input the user has never chosen.
-}
midiChanged : Midi.State -> Model -> ( Model, Cmd Msg )
midiChanged midi model =
    let
        badge =
            if model.midiReported then
                InstrumentBadge.inputsChanged model.session.data.settings.preferredInputs model.session.midi midi model.instrumentBadge

            else
                model.instrumentBadge

        updated =
            updateSession (\session -> { session | midi = midi }) { model | midiReported = True, instrumentBadge = badge }
    in
    ( updated, syncInput updated )


keyPressed : Timing -> Int -> Model -> ( Model, Cmd Msg )
keyPressed timing midi model =
    updateSession (\session -> { session | heldKeys = midi :: List.filter ((/=) midi) session.heldKeys }) model
        |> withPiece (Page.Piece.onNoteOn model.session timing midi)
        |> andThen (withExerciseCmd (\session -> Page.Exercise.onNoteOn session timing midi))
        |> andThen (withScalesExerciseCmd (\session -> Page.ScalesExercise.onNoteOn session timing midi))


keyReleased : Timing -> Int -> Model -> ( Model, Cmd Msg )
keyReleased timing midi model =
    updateSession (\session -> { session | heldKeys = List.filter ((/=) midi) session.heldKeys }) model
        |> withPiece (Page.Piece.onNoteOff timing midi)


addPieces : List Incoming.PickedScore -> Model -> ( Model, Cmd Msg )
addPieces scores model =
    let
        add score ( current, cmds ) =
            let
                ( id, seeded ) =
                    freshId current

                fromFile =
                    FileDetails.fromDeclared score.declared

                piece =
                    { id = id
                    , title = nonEmpty fromFile.title score.name
                    , composer = fromFile.composer
                    , arranger = fromFile.arranger
                    , genre = Nothing
                    , period = Nothing
                    , fileName = score.name
                    , musicXml = score.musicXml
                    , chosenKey = Nothing
                    , filledByAssistant = []
                    , addedAt = current.session.now
                    , lastOpenedAt = current.session.now
                    , edition = Nothing
                    }

                ( asked, askCmd ) =
                    if current.session.data.settings.assistant.fillNewPieces then
                        askAssistant FillIn piece score.declared seeded

                    else
                        ( seeded, Cmd.none )
            in
            ( updateData (\data -> { data | pieces = piece :: data.pieces }) asked, Outgoing.putRecord Outgoing.Pieces (Piece.encode piece) :: Outgoing.extractScore piece :: askCmd :: cmds )

        ( added, addCmds ) =
            List.foldl add ( model, [] ) scores
    in
    ( { added | notice = info ("Added " ++ Format.quantity (List.length scores) "piece" "pieces" ++ ".") }
    , Cmd.batch (navigateLibrary model.key Page.Library.Push yoursRecentlyOpened :: addCmds)
    )


{-| The Library as it is shown after adding pieces, so that the new pieces come first.
-}
yoursRecentlyOpened : LibraryQuery
yoursRecentlyOpened =
    let
        none =
            Facets.none
    in
    { selection = { none | source = Just Facets.Yours }, sort = Sort.RecentlyOpened, view = PiecesView }


importBundle : String -> Model -> ( Model, Cmd Msg )
importBundle text model =
    case Decode.decodeString Bundle.decoder text of
        Ok bundle ->
            let
                merged =
                    Bundle.merge bundle.data model.session.data

                imported =
                    updateData (\_ -> merged) { model | notice = info ("Imported " ++ Format.quantity (List.length bundle.data.pieces) "piece" "pieces" ++ " and " ++ Format.quantity (List.length bundle.data.attempts) "attempt" "attempts" ++ ".") }
                        |> updateSession (Session.setDeviceAnalyses Dict.empty)
            in
            ( imported, Cmd.batch [ Outgoing.replaceAll merged, syncInput imported, extractUnanalysed imported ] )

        Err error ->
            ( { model | notice = problem ("That file is not a piopiano bundle: " ++ Decode.errorToString error) }, Cmd.none )



-- ANALYSIS


byPieceId : List PieceIndex -> Dict.Dict String PieceIndex
byPieceId analyses =
    Dict.fromList (List.map (\analysis -> ( analysis.pieceId, analysis )) analyses)


{-| Takes the manifest of the built-in pieces and their shipped grades.
Grades that are missing or were worked out by another version of the analyser are not used,
and neither is the exercise index shipped with them, so that the built-in pieces are analysed on the device.
-}
builtInsListed : List BuiltIn.Entry -> Maybe Incoming.ShippedGrades -> Session -> Session
builtInsListed entries shipped session =
    case shipped of
        Just { analyserVersion, grades } ->
            if analyserVersion == PieceIndex.version then
                Session.setShippedGrades grades { session | builtIns = entries }

            else
                { session | builtIns = entries, builtInIndex = Session.Unreadable }

        Nothing ->
            { session | builtIns = entries, builtInIndex = Session.Unreadable }


{-| Asks for the built-in pieces' exercise index, unless it has been asked for already.
-}
readBuiltInIndex : Model -> ( Model, Cmd Msg )
readBuiltInIndex model =
    case model.session.builtInIndex of
        Session.NotRead ->
            ( updateSession (\session -> { session | builtInIndex = Session.Reading }) model, Outgoing.readBuiltInIndex )

        _ ->
            ( model, Cmd.none )


{-| Keeps the built-in pieces' exercise index, or analyses the built-in pieces on the device when it could not be read,
and opens the exercise screen if it was waiting for the index.
-}
builtInIndexSettled : Session.BuiltInIndex -> Model -> ( Model, Cmd Msg )
builtInIndexSettled builtInIndex model =
    let
        settled =
            updateSession (\session -> { session | builtInIndex = builtInIndex }) model

        ( opened, openCmd ) =
            case ( settled.route, settled.exercise, settled.exerciseRequest ) of
                ( ExerciseRoute, Nothing, Just request ) ->
                    openExercise request settled

                ( ExerciseSamplesRoute, _, _ ) ->
                    requestSampleExcerpts settled

                _ ->
                    ( settled, Cmd.none )
    in
    case builtInIndex of
        Session.Unreadable ->
            ( opened, Cmd.batch [ openCmd, extractUnanalysed opened ] )

        _ ->
            ( opened, openCmd )


{-| Asks for the steps of every piece, own or built-in, that has no current analysis, one request each.
-}
extractUnanalysed : Model -> Cmd Msg
extractUnanalysed model =
    Session.pieces model.session
        |> List.filter (\piece -> not (Session.isAnalysed model.session piece.id))
        |> List.map Outgoing.extractScore
        |> Cmd.batch


{-| Queues the analysis of a piece whose steps have arrived, in place of any earlier analysis of it still under way.
Analyses are carried out a turn at a time, each turn in its own update, so that the page keeps responding while a long piece is analysed.
-}
scoreExtracted : String -> List Measure.Measure -> List Step.Step -> Model -> ( Model, Cmd Msg )
scoreExtracted pieceId measures steps model =
    if Session.findPiece pieceId model.session /= Nothing then
        ( { model | analysing = List.filter (\analysing -> Indexing.pieceIdOf analysing /= pieceId) model.analysing ++ [ Indexing.begin pieceId measures steps ] }
        , if List.isEmpty model.analysing then
            nextAnalysisTurn

          else
            Cmd.none
        )

    else
        ( model, Cmd.none )


{-| Waits for the browser to handle other events, then continues the analysis at the front of the queue.
-}
nextAnalysisTurn : Cmd Msg
nextAnalysisTurn =
    Process.sleep 0 |> Task.perform (\_ -> AnalysisContinued)


continueAnalysis : Model -> ( Model, Cmd Msg )
continueAnalysis model =
    case model.analysing of
        [] ->
            ( model, Cmd.none )

        first :: rest ->
            case Indexing.continue first of
                Indexing.Unfinished next ->
                    ( { model | analysing = next :: rest }, nextAnalysisTurn )

                Indexing.Finished pieceIndex ->
                    let
                        ( stored, cmd ) =
                            storeAnalysis pieceIndex { model | analysing = rest }
                    in
                    ( stored
                    , if List.isEmpty rest then
                        cmd

                      else
                        Cmd.batch [ cmd, nextAnalysisTurn ]
                    )


{-| Stores what exercise selection needs from a finished analysis, worked out once rather than each time exercises are chosen.
-}
storeAnalysis : PieceIndex -> Model -> ( Model, Cmd Msg )
storeAnalysis pieceIndex model =
    if Session.findPiece pieceIndex.pieceId model.session /= Nothing then
        ( updateSession (Session.putDeviceAnalysis pieceIndex) model
        , Outgoing.putRecord Outgoing.Analyses (PieceIndex.encode pieceIndex)
        )

    else
        ( model, Cmd.none )



-- ASSISTANT


{-| Asks the assistant about a piece in the library, starting with the text its file declares.
Nothing is sent while the assistant is off.
-}
askAbout : Purpose -> String -> Model -> ( Model, Cmd Msg )
askAbout purpose id model =
    case findPiece id model of
        Just piece ->
            if Assistant.isReady model.session.data.settings.assistant then
                ( setAssistantStatus id (Just (Reading purpose)) model, Outgoing.readDeclarations piece )

            else
                ( model, Cmd.none )

        Nothing ->
            ( model, Cmd.none )


declarationsRead : String -> Declared -> Model -> ( Model, Cmd Msg )
declarationsRead id declared model =
    case ( Session.assistantStatus id model.session, findPiece id model ) of
        ( Just (Reading purpose), Just piece ) ->
            askAssistant purpose piece declared model

        _ ->
            ( model, Cmd.none )


{-| Sends the assistant the piece's file name and the text its file declares. Nothing is sent while the assistant is off.
-}
askAssistant : Purpose -> Piece -> Declared -> Model -> ( Model, Cmd Msg )
askAssistant purpose piece declared model =
    let
        assistant =
            model.session.data.settings.assistant
    in
    if Assistant.isReady assistant then
        ( setAssistantStatus piece.id (Just (Asking purpose declared)) model
        , Outgoing.askAssistant assistant (Maybe.withDefault "" model.session.assistantPassword) piece.id (Prompt.forPiece piece.fileName declared)
        )

    else
        ( setAssistantStatus piece.id Nothing model, Cmd.none )


{-| Fills in a new piece's details from the reply, or keeps the proposals for the user to choose from.
-}
assistantReplied : String -> String -> Model -> ( Model, Cmd Msg )
assistantReplied id content model =
    case ( Session.assistantStatus id model.session, findPiece id model ) of
        ( Just (Asking purpose declared), Just piece ) ->
            let
                fromFile =
                    FileDetails.fromDeclared declared
            in
            case ( Reply.read { title = piece.title, fileTitle = fromFile.title, rights = declared.rights } content, purpose ) of
                ( Ok proposals, FillIn ) ->
                    savePiece (Fill.fill fromFile proposals piece) ( setAssistantStatus id Nothing model, Cmd.none )

                ( Ok proposals, Propose ) ->
                    ( setAssistantStatus id (Just (Proposed proposals)) model, Cmd.none )

                ( Err _, _ ) ->
                    ( setAssistantStatus id (Just (Failed purpose)) model, Cmd.none )

        _ ->
            ( model, Cmd.none )


assistantFailed : String -> Model -> ( Model, Cmd Msg )
assistantFailed id model =
    case Session.assistantStatus id model.session of
        Just (Asking purpose _) ->
            ( setAssistantStatus id (Just (Failed purpose)) model, Cmd.none )

        _ ->
            ( model, Cmd.none )


setAssistantStatus : String -> Maybe Status -> Model -> Model
setAssistantStatus id status =
    updateSession (\session -> { session | assistant = Dict.update id (always status) session.assistant })



-- MODEL HELPERS


findPiece : String -> Model -> Maybe Piece
findPiece id model =
    List.filter (\piece -> piece.id == id) model.session.data.pieces |> List.head


{-| Applies a second update after a first, keeping the commands of both.
-}
andThen : (Model -> ( Model, Cmd Msg )) -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
andThen next ( model, cmd ) =
    next model |> Tuple.mapSecond (\nextCmd -> Cmd.batch [ cmd, nextCmd ])


freshId : Model -> ( String, Model )
freshId model =
    let
        ( id, seed ) =
            Random.step Id.generator model.seed
    in
    ( id, { model | seed = seed } )


updateSession : (Session -> Session) -> Model -> Model
updateSession change model =
    { model | session = change model.session }


updateData : (Bundle.Data -> Bundle.Data) -> Model -> Model
updateData change =
    updateSession (\session -> { session | data = change session.data })


mapPiece : (Page.Piece.Model -> Page.Piece.Model) -> Model -> Model
mapPiece change model =
    { model | piece = Maybe.map change model.piece }


replacePiece : Piece -> Model -> Model
replacePiece piece =
    updateData (\data -> { data | pieces = List.map (replaceIf piece) data.pieces })


replaceIf : { a | id : String } -> { a | id : String } -> { a | id : String }
replaceIf replacement current =
    if current.id == replacement.id then
        replacement

    else
        current


nonEmpty : String -> String -> String
nonEmpty preferred fallback =
    if String.isEmpty (String.trim preferred) then
        fallback

    else
        String.trim preferred



-- VIEW


view : Model -> Browser.Document Msg
view model =
    { title = pageTitle model
    , body =
        [ Html.div [ Attr.class ("app " ++ appearanceClass model.session.data.settings.appearance) ]
            [ noticeBanner model.notice
            , if isReady model then
                pageBehindPreparing model

              else
                Html.p [ Attr.class "loading" ] [ Html.text "Loading your library…" ]
            ]
        ]
    }


{-| The page, kept out of reach behind the progress dialog while the user's own pieces are prepared.
-}
pageBehindPreparing : Model -> Html Msg
pageBehindPreparing model =
    let
        progress =
            Page.Preparing.progress (List.head model.analysing |> Maybe.map Indexing.pieceIdOf) (Session.ownPiecesWaitingForAnalysis model.session)

        -- The page keeps the same place in the document either way, so that closing the dialog does not rebuild it.
        behind =
            Html.div (Attr.class "app-page" :: (progress |> Maybe.map (\_ -> [ Attr.attribute "inert" "" ]) |> Maybe.withDefault [])) [ page model ]
    in
    Html.div [ Attr.class "app-page" ] (behind :: (progress |> Maybe.map (Page.Preparing.view >> List.singleton) |> Maybe.withDefault []))


page : Model -> Html Msg
page model =
    case ( model.route, model.piece ) of
        ( HomeRoute, _ ) ->
            withHeader AppHeader.AtHome model (Html.map HomeMsg (Page.Home.view model.session model.home))

        ( LibraryRoute query, _ ) ->
            withHeader AppHeader.AtLibrary model (Html.map LibraryMsg (Page.Library.view model.session query model.library))

        ( CollectionRoute _ query, _ ) ->
            withHeader AppHeader.AtCollection
                model
                (Html.map CollectionMsg (Page.Collection.view model.session (Route.toPath (LibraryRoute model.libraryQuery)) query model.collection))

        ( SettingsRoute, _ ) ->
            Html.map SettingsMsg (Page.Settings.view model.session model.settings)

        ( PieceRoute _, Just pieceModel ) ->
            Html.map PieceMsg (Page.PieceView.view model.session model.instrumentBadge pieceModel)

        ( PieceRoute _, Nothing ) ->
            Html.p [ Attr.class "loading" ] [ Html.text "Loading the score…" ]

        ( SightReadingRoute, _ ) ->
            Html.map SightReadingMsg (Page.SightReadingView.view model.session model.instrumentBadge model.sightReading)

        ( ExerciseRoute, _ ) ->
            case model.exercise of
                Just exercise ->
                    Html.map ExerciseMsg (Page.ExerciseView.view model.session exercise)

                Nothing ->
                    if Session.isPreparingExercises model.session then
                        Html.p [ Attr.class "loading", Attr.attribute "role" "status" ] [ Html.text "Preparing exercises…" ]

                    else
                        Html.text ""

        ( ExerciseSamplesRoute, _ ) ->
            Html.map ExerciseSamplesMsg (Page.ExerciseSamplesView.view model.session model.exerciseSamples)

        ( ScalesRoute, _ ) ->
            Html.map ScalesMsg (Page.ScalesView.view model.session model.instrumentBadge)

        ( ScalesExerciseRoute _, _ ) ->
            model.scalesExercise |> Maybe.map (Page.ScalesExerciseView.view model.session >> Html.map ScalesExerciseMsg) |> Maybe.withDefault (Html.text "")

        ( ScaleItemRoute _, Just pieceModel ) ->
            Html.map PieceMsg (Page.PieceView.view model.session model.instrumentBadge pieceModel)

        ( ScalesSamplesRoute, _ ) ->
            Html.map ScalesSamplesMsg (Page.ScalesSamplesView.view model.scalesSamples)

        _ ->
            Html.main_ [ Attr.class "page" ]
                [ Html.h1 [] [ Html.text "Not found" ]
                , Html.a [ Attr.class "button", Attr.href "/" ] [ Html.text "Back to Home" ]
                ]


{-| Puts the app header above a page. The header keeps the same place in the document on every page that has it,
so that the search field keeps its focus when typing in it opens the Library.
-}
withHeader : AppHeader.Place -> Model -> Html Msg -> Html Msg
withHeader place model content =
    Html.div [ Attr.class "app-shell" ]
        [ Html.map HeaderMsg (AppHeader.view model.session.midi model.instrumentBadge place model.libraryQuery)
        , content
        ]


{-| Notices raised on the Library, such as the result of adding pieces, belong to it and are cleared on leaving it.
Changing the Library's query does not count as leaving it.
-}
noticeAfterRouteChange : Route -> Route -> Maybe Notice -> Maybe Notice
noticeAfterRouteChange from to notice =
    if isLibrary from && not (isLibrary to) then
        Nothing

    else
        notice


isLibrary : Route -> Bool
isLibrary route =
    case route of
        LibraryRoute _ ->
            True

        _ ->
            False


type alias Notice =
    { text : String
    , isProblem : Bool
    }


info : String -> Maybe Notice
info text =
    Just { text = text, isProblem = False }


problem : String -> Maybe Notice
problem text =
    Just { text = text, isProblem = True }


keepUnlessText : String -> Notice -> Maybe Notice
keepUnlessText text notice =
    if notice.text == text then
        Nothing

    else
        Just notice


{-| Confirmations disappear on their own; problems stay until dismissed so they cannot be missed.
-}
expireNewInfo : Maybe Notice -> Maybe Notice -> Cmd Msg
expireNewInfo before after =
    case after of
        Just notice ->
            if before /= after && not notice.isProblem then
                Process.sleep 6000 |> Task.perform (\_ -> NoticeExpired notice.text)

            else
                Cmd.none

        Nothing ->
            Cmd.none


noticeBanner : Maybe Notice -> Html Msg
noticeBanner notice =
    case notice of
        Just { text, isProblem } ->
            Html.div
                [ Attr.classList [ ( "notice", True ), ( "notice-problem", isProblem ) ]
                , Attr.attribute "role"
                    (if isProblem then
                        "alert"

                     else
                        "status"
                    )
                ]
                [ Html.span [] [ Html.text text ]
                , Html.button [ Attr.class "button button-quiet", Events.onClick NoticeDismissed, Attr.attribute "aria-label" "Dismiss" ] [ Html.text "✕" ]
                ]

        Nothing ->
            Html.text ""


pageTitle : Model -> String
pageTitle model =
    case ( model.route, model.piece ) of
        ( PieceRoute _, Just pieceModel ) ->
            pieceModel.piece.title ++ " · piopiano"

        ( ScaleItemRoute _, Just pieceModel ) ->
            pieceModel.piece.title ++ " · piopiano"

        ( ScalesRoute, _ ) ->
            "Scales · piopiano"

        ( ScalesExerciseRoute _, _ ) ->
            "Scales exercise · piopiano"

        ( ScalesSamplesRoute, _ ) ->
            "Example scales · piopiano"

        ( CollectionRoute _ _, _ ) ->
            Page.Collection.title model.session model.collection |> Maybe.map (\title -> title ++ " · piopiano") |> Maybe.withDefault "piopiano"

        ( HomeRoute, _ ) ->
            "Home · piopiano"

        ( LibraryRoute _, _ ) ->
            "Library · piopiano"

        ( SettingsRoute, _ ) ->
            "Settings · piopiano"

        ( SightReadingRoute, _ ) ->
            "Sight-reading · piopiano"

        ( ExerciseRoute, _ ) ->
            "Exercise · piopiano"

        ( ExerciseSamplesRoute, _ ) ->
            "Example exercises · piopiano"

        _ ->
            "piopiano"


appearanceClass : Appearance -> String
appearanceClass appearance =
    case appearance of
        System ->
            ""

        Light ->
            "theme-light"

        Dark ->
            "theme-dark"
