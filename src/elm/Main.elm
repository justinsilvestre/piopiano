module Main exposing (main)

{-| The application: routing, the shared session, persistence of every change, and the wiring
between the bridges and the pages.
-}

import Bridge.Incoming as Incoming
import Bridge.Outgoing as Outgoing
import Browser
import Browser.Navigation as Nav
import Bundle
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Id
import Json.Decode as Decode
import Json.Encode as Encode
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section
import Midi
import Page.Library
import Page.Piece
import Page.PieceView
import Page.Settings
import Ports
import Progress.Attempt as Attempt
import Random
import Route exposing (Route(..))
import Session exposing (Session)
import Settings exposing (Appearance(..))
import Task
import Time
import Ui.Format as Format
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
    }


type alias Model =
    { key : Nav.Key
    , route : Route
    , session : Session
    , seed : Random.Seed
    , loaded : Bool
    , notice : Maybe String
    , library : Page.Library.Model
    , settings : Page.Settings.Model
    , piece : Maybe Page.Piece.Model
    }


type Msg
    = LinkClicked Browser.UrlRequest
    | UrlChanged Url
    | BridgeEvent (Result Decode.Error Incoming.Event)
    | Tick Time.Posix
    | ZoneReceived Time.Zone
    | NoticeDismissed
    | LibraryMsg Page.Library.Msg
    | SettingsMsg Page.Settings.Msg
    | PieceMsg Page.Piece.Msg


init : Flags -> Url -> Nav.Key -> ( Model, Cmd Msg )
init flags url key =
    ( { key = key
      , route = Route.fromUrl url
      , session =
            { data = emptyData
            , midi = initialMidi flags.midiSupported
            , now = Time.millisToPosix flags.now
            , zone = Time.utc
            , heldKeys = []
            }
      , seed = Random.initialSeed flags.seed
      , loaded = False
      , notice = Nothing
      , library = Page.Library.init
      , settings = Page.Settings.init
      , piece = Nothing
      }
    , Cmd.batch [ Outgoing.loadStorage, Task.perform ZoneReceived Time.here ]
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
    { pieces = [], sections = [], attempts = [], settings = Settings.default }


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ Ports.receive (Decode.decodeValue Incoming.decoder >> BridgeEvent)
        , Time.every 1000 Tick
        ]



-- UPDATE


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        LinkClicked (Browser.Internal url) ->
            ( model, Nav.pushUrl model.key (Url.toString url) )

        LinkClicked (Browser.External href) ->
            ( model, Nav.load href )

        UrlChanged url ->
            enterRoute (Route.fromUrl url) { model | piece = Nothing }

        BridgeEvent (Ok event) ->
            handleEvent event model

        BridgeEvent (Err error) ->
            ( { model | notice = Just ("Unexpected message from the bridge: " ++ Decode.errorToString error) }, Cmd.none )

        Tick now ->
            ( updateSession (\session -> { session | now = now }) model, Cmd.none )

        ZoneReceived zone ->
            ( updateSession (\session -> { session | zone = zone }) model, Cmd.none )

        NoticeDismissed ->
            ( { model | notice = Nothing }, Cmd.none )

        LibraryMsg libraryMsg ->
            let
                ( library, cmd, effects ) =
                    Page.Library.update libraryMsg model.library
            in
            List.foldl applyLibraryEffect ( { model | library = library }, Cmd.map LibraryMsg cmd ) effects

        SettingsMsg settingsMsg ->
            let
                ( settings, cmd, effects ) =
                    Page.Settings.update settingsMsg model.settings
            in
            List.foldl applySettingsEffect ( { model | settings = settings }, Cmd.map SettingsMsg cmd ) effects

        PieceMsg pieceMsg ->
            withPiece (Page.Piece.update model.session pieceMsg) model


enterRoute : Route -> Model -> ( Model, Cmd Msg )
enterRoute route model =
    case ( route, model.loaded ) of
        ( PieceRoute id, True ) ->
            case List.filter (\piece -> piece.id == id) model.session.data.pieces of
                piece :: _ ->
                    openPiece piece { model | route = route }

                [] ->
                    ( { model | route = NotFoundRoute }, Cmd.none )

        _ ->
            ( { model | route = route }, Outgoing.stopPlayback )


openPiece : Piece -> Model -> ( Model, Cmd Msg )
openPiece piece model =
    let
        touched =
            { piece | lastOpenedAt = model.session.now }
    in
    ( { model | piece = Just (Page.Piece.init touched) } |> replacePiece touched
    , Outgoing.putRecord Outgoing.Pieces (Piece.encode touched)
    )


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


applyLibraryEffect : Page.Library.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applyLibraryEffect effect ( model, cmd ) =
    case effect of
        Page.Library.RenamePiece { id, title, composer } ->
            case List.filter (\piece -> piece.id == id) model.session.data.pieces of
                piece :: _ ->
                    let
                        renamed =
                            { piece | title = String.trim title, composer = String.trim composer }
                    in
                    ( replacePiece renamed model, Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Pieces (Piece.encode renamed) ] )

                [] ->
                    ( model, cmd )

        Page.Library.DeletePiece id ->
            deletePiece id ( model, cmd )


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
        model
    , Cmd.batch [ cmd, Outgoing.deleteRecords Outgoing.Pieces [ id ], Outgoing.deleteRecords Outgoing.Sections sectionIds, Outgoing.deleteRecords Outgoing.Attempts attemptIds ]
    )


applySettingsEffect : Page.Settings.Effect -> ( Model, Cmd Msg ) -> ( Model, Cmd Msg )
applySettingsEffect effect ( model, cmd ) =
    case effect of
        Page.Settings.SaveSettings settings ->
            ( updateData (\data -> { data | settings = settings }) model
            , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.SettingsStore (Settings.encode settings), Outgoing.selectMidiInput settings.midiInputId ]
            )

        Page.Settings.ExportData ->
            ( model
            , Cmd.batch
                [ cmd
                , Outgoing.downloadFile ("piopiano-" ++ Format.date model.session.zone model.session.now ++ ".json")
                    (Encode.encode 2 (Bundle.encode { exportedAt = model.session.now, data = model.session.data }))
                ]
            )

        Page.Settings.ClearData ->
            ( updateData (\_ -> emptyData) { model | piece = Nothing, notice = Just "All data deleted." }, Cmd.batch [ cmd, Outgoing.clearStorage ] )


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
                ( id, seeded ) =
                    freshId model

                section =
                    build id
            in
            ( updateData (\data -> { data | sections = section :: data.sections }) seeded
                |> mapPiece (\pieceModel -> { pieceModel | selectedSectionId = Just id })
            , Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Sections (Section.encode section) ]
            )

        Page.Piece.UpdateSection section ->
            ( updateData (\data -> { data | sections = List.map (replaceIf section) data.sections }) model, Cmd.batch [ cmd, Outgoing.putRecord Outgoing.Sections (Section.encode section) ] )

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
                    keyPressed midi model
            in
            ( pressed, Cmd.batch [ cmd, pressedCmd ] )

        Page.Piece.KeyReleased midi ->
            ( keyReleased midi model, cmd )



-- BRIDGE EVENTS


handleEvent : Incoming.Event -> Model -> ( Model, Cmd Msg )
handleEvent event model =
    case event of
        Incoming.StorageLoaded loaded ->
            let
                data =
                    { pieces = loaded.pieces, sections = loaded.sections, attempts = loaded.attempts, settings = Maybe.withDefault Settings.default loaded.settings }

                ( entered, cmd ) =
                    enterRoute model.route (updateData (\_ -> data) { model | loaded = True })
            in
            ( entered, Cmd.batch [ cmd, Outgoing.selectMidiInput data.settings.midiInputId ] )

        Incoming.StorageFailed message ->
            ( { model | notice = Just ("Storage problem: " ++ message) }, Cmd.none )

        Incoming.MidiChanged midi ->
            ( updateSession (\session -> { session | midi = midi }) model, Cmd.none )

        Incoming.MidiNoteOn midi ->
            keyPressed midi model

        Incoming.MidiNoteOff midi ->
            ( keyReleased midi model, Cmd.none )

        Incoming.PlaybackPosition index ->
            ( mapPiece (Page.Piece.onPlaybackPosition index) model, Cmd.none )

        Incoming.PlaybackEnded ->
            ( mapPiece (Page.Piece.onPlaybackEnded model.session) model, Cmd.none )

        Incoming.ScoresPicked scores ->
            addPieces scores model

        Incoming.FileRejected { name, reason } ->
            ( { model | notice = Just ("Could not add " ++ name ++ ": " ++ reason) }, Cmd.none )

        Incoming.BundlePicked text ->
            importBundle text model


keyPressed : Int -> Model -> ( Model, Cmd Msg )
keyPressed midi model =
    updateSession (\session -> { session | heldKeys = midi :: List.filter ((/=) midi) session.heldKeys }) model
        |> withPiece (Page.Piece.onNoteOn model.session midi)


keyReleased : Int -> Model -> Model
keyReleased midi =
    updateSession (\session -> { session | heldKeys = List.filter ((/=) midi) session.heldKeys })


addPieces : List Incoming.PickedScore -> Model -> ( Model, Cmd Msg )
addPieces scores model =
    let
        add score ( current, cmds ) =
            let
                ( id, seeded ) =
                    freshId current

                piece =
                    { id = id
                    , title = nonEmpty score.title score.name
                    , composer = score.composer
                    , fileName = score.name
                    , musicXml = score.musicXml
                    , addedAt = current.session.now
                    , lastOpenedAt = current.session.now
                    }
            in
            ( updateData (\data -> { data | pieces = piece :: data.pieces }) seeded, Outgoing.putRecord Outgoing.Pieces (Piece.encode piece) :: cmds )

        ( added, puts ) =
            List.foldl add ( model, [] ) scores
    in
    ( { added | notice = Just ("Added " ++ String.fromInt (List.length scores) ++ " piece(s).") }, Cmd.batch puts )


importBundle : String -> Model -> ( Model, Cmd Msg )
importBundle text model =
    case Decode.decodeString Bundle.decoder text of
        Ok bundle ->
            let
                merged =
                    Bundle.merge bundle.data model.session.data
            in
            ( updateData (\_ -> merged) { model | notice = Just ("Imported " ++ String.fromInt (List.length bundle.data.pieces) ++ " piece(s) and " ++ String.fromInt (List.length bundle.data.attempts) ++ " attempt(s).") }
            , Cmd.batch [ Outgoing.replaceAll merged, Outgoing.selectMidiInput merged.settings.midiInputId ]
            )

        Err error ->
            ( { model | notice = Just ("That file is not a piopiano bundle: " ++ Decode.errorToString error) }, Cmd.none )



-- MODEL HELPERS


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
            , if model.loaded then
                page model

              else
                Html.p [ Attr.class "loading" ] [ Html.text "Loading your library…" ]
            ]
        ]
    }


page : Model -> Html Msg
page model =
    case ( model.route, model.piece ) of
        ( LibraryRoute, _ ) ->
            Html.map LibraryMsg (Page.Library.view model.session model.library)

        ( SettingsRoute, _ ) ->
            Html.map SettingsMsg (Page.Settings.view model.session model.settings)

        ( PieceRoute _, Just pieceModel ) ->
            Html.map PieceMsg (Page.PieceView.view model.session pieceModel)

        _ ->
            Html.main_ [ Attr.class "page" ]
                [ Html.h1 [] [ Html.text "Not found" ]
                , Html.a [ Attr.class "button", Attr.href "/" ] [ Html.text "Back to the library" ]
                ]


noticeBanner : Maybe String -> Html Msg
noticeBanner notice =
    case notice of
        Just text ->
            Html.div [ Attr.class "notice", Attr.attribute "role" "status" ]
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

        ( SettingsRoute, _ ) ->
            "Settings · piopiano"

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
