module Page.Settings exposing (Effect(..), Model, Msg, connectionChecked, init, update, view)

{-| The settings screen: instrument and sound preferences, appearance, the assistant, and data export, import, and deletion.
-}

import Assistant.Status exposing (Connection)
import Bridge.Outgoing as Outgoing
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Midi
import Page.SettingsAssistant as SettingsAssistant
import Session exposing (Session)
import Settings exposing (Appearance(..), Settings, SoundOutput(..))
import Ui.Aria as Aria


type alias Model =
    { confirmingClear : Bool
    , assistant : SettingsAssistant.Model
    }


type Msg
    = SettingsChanged Settings
    | InputChosen Midi.Device
    | ExportPressed
    | ImportPressed
    | ClearPressed
    | ClearConfirmed
    | ClearCancelled
    | AssistantMsg SettingsAssistant.Msg


type Effect
    = SaveSettings Settings
    | ChooseInput Midi.Device
    | ExportData
    | ClearData
    | SaveAssistantPassword (Maybe String)
    | CheckAssistantConnection


init : Model
init =
    { confirmingClear = False, assistant = SettingsAssistant.init }


connectionChecked : Connection -> Model -> Model
connectionChecked connection model =
    { model | assistant = SettingsAssistant.connectionChecked connection model.assistant }


update : Settings -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update current msg model =
    case msg of
        SettingsChanged settings ->
            ( model, Cmd.none, [ SaveSettings settings ] )

        InputChosen device ->
            ( model, Cmd.none, [ ChooseInput device ] )

        ExportPressed ->
            ( model, Cmd.none, [ ExportData ] )

        ImportPressed ->
            ( model, Outgoing.pickBundle, [] )

        ClearPressed ->
            ( { model | confirmingClear = True }, Cmd.none, [] )

        ClearConfirmed ->
            ( { model | confirmingClear = False }, Cmd.none, [ ClearData ] )

        ClearCancelled ->
            ( { model | confirmingClear = False }, Cmd.none, [] )

        AssistantMsg assistantMsg ->
            let
                ( assistant, effects ) =
                    SettingsAssistant.update assistantMsg model.assistant
            in
            ( { model | assistant = assistant }, Cmd.none, List.map (assistantEffect current) effects )


assistantEffect : Settings -> SettingsAssistant.Effect -> Effect
assistantEffect settings effect =
    case effect of
        SettingsAssistant.SaveAssistant assistant ->
            SaveSettings { settings | assistant = assistant }

        SettingsAssistant.SavePassword password ->
            SaveAssistantPassword password

        SettingsAssistant.CheckConnection ->
            CheckAssistantConnection


view : Session -> Model -> Html Msg
view session model =
    let
        settings =
            session.data.settings
    in
    Html.main_ [ Attr.class "page page-settings" ]
        [ Html.header [ Attr.class "page-header" ]
            [ Html.a [ Attr.class "button button-quiet", Attr.href "/" ] [ Html.text "← Library" ]
            , Html.h1 [] [ Html.text "Settings" ]
            ]
        , Html.section [ Attr.class "settings-group" ]
            [ Html.h2 [] [ Html.text "Instrument" ]
            , midiStatus session.midi
            , Html.label []
                [ Html.text "MIDI input"
                , Html.select [ Events.on "input" (inputChosen session.midi), Attr.disabled (List.isEmpty session.midi.inputs) ]
                    (List.map (deviceOption session.midi.activeInputId) session.midi.inputs)
                ]
            , rememberedInputs settings
            , Html.label []
                [ Html.text "Sound output"
                , Html.select [ Events.onInput (\value -> SettingsChanged { settings | soundOutput = soundOutputFromValue value }) ]
                    (Html.option [ Attr.value "synth", Attr.selected (settings.soundOutput == BuiltInSynth) ] [ Html.text "Built-in sound" ]
                        :: List.map (outputOption settings.soundOutput) session.midi.outputs
                    )
                ]
            , Html.label [ Attr.class "checkbox" ]
                [ Html.input [ Attr.type_ "checkbox", Attr.checked settings.hearOwnNotes, Events.onCheck (\checked -> SettingsChanged { settings | hearOwnNotes = checked }) ] []
                , Html.text "Sound the notes I play while practicing"
                ]
            ]
        , Html.section [ Attr.class "settings-group" ]
            [ Html.h2 [] [ Html.text "Appearance" ]
            , Html.div [ Attr.class "segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" "Appearance" ]
                (List.map (appearanceButton settings) [ ( System, "System" ), ( Light, "Light" ), ( Dark, "Dark" ) ])
            ]
        , Html.map AssistantMsg (SettingsAssistant.view session.assistantPassword settings.assistant model.assistant)
        , Html.section [ Attr.class "settings-group" ]
            [ Html.h2 [] [ Html.text "Your data" ]
            , Html.p [] [ Html.text "Everything is stored on this device. Export a bundle to back it up or move it to another device." ]
            , Html.div [ Attr.class "button-row" ]
                [ Html.button [ Attr.class "button button-primary", Events.onClick ExportPressed ] [ Html.text "Export bundle" ]
                , Html.button [ Attr.class "button", Events.onClick ImportPressed ] [ Html.text "Import bundle" ]
                ]
            , clearControls model
            ]
        ]


midiStatus : Midi.State -> Html msg
midiStatus midi =
    Html.p [ Attr.class "midi-status" ]
        [ Html.text
            (if not midi.supported then
                "This browser does not offer MIDI access. On iOS, the app build with its own MIDI bridge is needed; on desktop, use Chrome, Edge, or Firefox."

             else
                case ( midi.error, midi.inputs ) of
                    ( Just error, _ ) ->
                        "MIDI is unavailable: " ++ error

                    ( Nothing, [] ) ->
                        "No MIDI instrument is connected. Plug one in and it will appear here."

                    ( Nothing, inputs ) ->
                        String.fromInt (List.length inputs) ++ " MIDI input(s) connected."
            )
        ]


deviceOption : Maybe String -> Midi.Device -> Html msg
deviceOption selected device =
    Html.option [ Attr.value device.id, Attr.selected (selected == Just device.id) ] [ Html.text device.name ]


{-| The inputs the user has chosen, most recent first, each of which can be forgotten.
-}
rememberedInputs : Settings -> Html Msg
rememberedInputs settings =
    if List.isEmpty settings.preferredInputs then
        Html.text ""

    else
        Html.div [ Attr.class "remembered-inputs" ]
            [ Html.p [] [ Html.text "Inputs you have chosen, most recent first. The app listens to the first one that is connected." ]
            , Html.ol []
                (List.map
                    (\name ->
                        Html.li []
                            [ Html.span [] [ Html.text name ]
                            , Html.button
                                [ Attr.class "button button-quiet"
                                , Attr.attribute "aria-label" ("Forget " ++ name)
                                , Events.onClick (SettingsChanged { settings | preferredInputs = List.filter ((/=) name) settings.preferredInputs })
                                ]
                                [ Html.text "Forget" ]
                            ]
                    )
                    settings.preferredInputs
                )
            ]


{-| Chooses the input picked from the list, and ignores an input that is no longer connected.
-}
inputChosen : Midi.State -> Decode.Decoder Msg
inputChosen midi =
    Events.targetValue
        |> Decode.andThen
            (\id ->
                case List.filter (\device -> device.id == id) midi.inputs of
                    device :: _ ->
                        Decode.succeed (InputChosen device)

                    [] ->
                        Decode.fail ("unknown input " ++ id)
            )


outputOption : SoundOutput -> Midi.Device -> Html msg
outputOption selected device =
    Html.option [ Attr.value ("midi:" ++ device.id), Attr.selected (selected == MidiOutput device.id) ] [ Html.text device.name ]


appearanceButton : Settings -> ( Appearance, String ) -> Html Msg
appearanceButton settings ( appearance, label ) =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-selected", settings.appearance == appearance ) ]
        , Aria.pressed (settings.appearance == appearance)
        , Events.onClick (SettingsChanged { settings | appearance = appearance })
        ]
        [ Html.text label ]


clearControls : Model -> Html Msg
clearControls model =
    if model.confirmingClear then
        Html.div [ Attr.class "button-row" ]
            [ Html.span [] [ Html.text "This removes every piece and all progress from this device." ]
            , Html.button [ Attr.class "button button-danger", Events.onClick ClearConfirmed ] [ Html.text "Delete everything" ]
            , Html.button [ Attr.class "button", Events.onClick ClearCancelled ] [ Html.text "Cancel" ]
            ]

    else
        Html.button [ Attr.class "button button-quiet", Events.onClick ClearPressed ] [ Html.text "Delete all data…" ]


soundOutputFromValue : String -> SoundOutput
soundOutputFromValue value =
    if String.startsWith "midi:" value then
        MidiOutput (String.dropLeft 5 value)

    else
        BuiltInSynth
