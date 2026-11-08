module Page.SettingsAssistant exposing (Check, Effect(..), Model, Msg, connectionChecked, init, update, view)

{-| The assistant's part of the settings screen: turning it on, the server's address and
credentials, checking the connection, choosing a model, and filling in new pieces.
-}

import Assistant.Status exposing (Connection(..))
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Settings.Assistant exposing (Assistant)
import Ui.Choice as Choice


{-| `passwordDraft` holds the password being typed, while the user enters one.
-}
type alias Model =
    { passwordDraft : Maybe String
    , check : Check
    }


type Check
    = NotChecked
    | Checking
    | Checked Connection


type Msg
    = Changed Assistant
    | PasswordTyped String
    | PasswordSubmitted
    | PasswordChangePressed
    | PasswordCancelled
    | PasswordRemoved
    | CheckPressed


type Effect
    = SaveAssistant Assistant
    | SavePassword (Maybe String)
    | CheckConnection


init : Model
init =
    { passwordDraft = Nothing, check = NotChecked }


update : Msg -> Model -> ( Model, List Effect )
update msg model =
    case msg of
        Changed assistant ->
            ( model, [ SaveAssistant assistant ] )

        PasswordTyped draft ->
            ( { model | passwordDraft = Just draft }, [] )

        PasswordSubmitted ->
            ( { model | passwordDraft = Nothing, check = NotChecked }, [ SavePassword (Maybe.andThen nonEmpty model.passwordDraft) ] )

        PasswordChangePressed ->
            ( { model | passwordDraft = Just "" }, [] )

        PasswordCancelled ->
            ( { model | passwordDraft = Nothing }, [] )

        PasswordRemoved ->
            ( { model | check = NotChecked }, [ SavePassword Nothing ] )

        CheckPressed ->
            ( { model | check = Checking }, [ CheckConnection ] )


connectionChecked : Connection -> Model -> Model
connectionChecked connection model =
    { model | check = Checked connection }


nonEmpty : String -> Maybe String
nonEmpty text =
    if String.isEmpty text then
        Nothing

    else
        Just text


view : Maybe String -> Assistant -> Model -> Html Msg
view password assistant model =
    Html.section [ Attr.class "settings-group", Attr.attribute "aria-labelledby" "assistant-heading" ]
        (Html.h2 [ Attr.id "assistant-heading" ] [ Html.text "Assistant" ]
            :: Html.p [] [ Html.text "The assistant is a language model server of your own, such as Ollama. It fills in the details of pieces, such as the composer and genre. For this the app sends it the file name and the text a score file declares about itself, such as its title and the names printed on the page. It never sends the notes or your progress." ]
            :: Html.label [ Attr.class "checkbox" ]
                [ Html.input [ Attr.type_ "checkbox", Attr.checked assistant.enabled, Events.onCheck (\enabled -> Changed { assistant | enabled = enabled }) ] []
                , Html.text "Use the assistant"
                ]
            :: (if assistant.enabled then
                    options password assistant model

                else
                    []
               )
        )


options : Maybe String -> Assistant -> Model -> List (Html Msg)
options password assistant model =
    [ Html.label []
        [ Html.text "Server address"
        , Html.input [ Attr.type_ "url", Attr.value assistant.serverUrl, Attr.placeholder "http://localhost:11434", Events.onInput (\url -> Changed { assistant | serverUrl = url }) ] []
        ]
    , Html.label []
        [ Html.text "Username, if the server asks for one"
        , Html.input [ Attr.value assistant.username, Attr.attribute "autocomplete" "off", Events.onInput (\username -> Changed { assistant | username = username }) ] []
        ]
    , passwordControls password model
    , Html.div [ Attr.class "button-row" ]
        [ Html.button [ Attr.class "button", Attr.disabled (String.isEmpty (String.trim assistant.serverUrl)), Events.onClick CheckPressed ] [ Html.text "Check connection" ]
        , Html.span [ Attr.class "assistant-check", Attr.attribute "role" "status" ] [ Html.text (checkMessage model.check) ]
        ]
    , Choice.view "Model" (modelOptions assistant model.check) (nonEmpty assistant.model) (\chosen -> Changed { assistant | model = Maybe.withDefault "" chosen })
    , Html.label [ Attr.class "checkbox" ]
        [ Html.input [ Attr.type_ "checkbox", Attr.checked assistant.fillNewPieces, Events.onCheck (\fill -> Changed { assistant | fillNewPieces = fill }) ] []
        , Html.text "Fill in details of new pieces"
        ]
    ]


{-| Once a password is saved, only the fact that there is one is shown.
-}
passwordControls : Maybe String -> Model -> Html Msg
passwordControls password model =
    case ( model.passwordDraft, password ) of
        ( Nothing, Just _ ) ->
            Html.div [ Attr.class "button-row" ]
                [ Html.span [] [ Html.text "A password is saved." ]
                , Html.button [ Attr.class "button button-quiet", Events.onClick PasswordChangePressed ] [ Html.text "Change password" ]
                , Html.button [ Attr.class "button button-quiet", Events.onClick PasswordRemoved ] [ Html.text "Remove password" ]
                ]

        ( draft, _ ) ->
            Html.form [ Attr.class "button-row password-form", Events.onSubmit PasswordSubmitted ]
                [ Html.label []
                    [ Html.text "Password, if the server asks for one"
                    , Html.input [ Attr.type_ "password", Attr.attribute "autocomplete" "new-password", Attr.value (Maybe.withDefault "" draft), Events.onInput PasswordTyped ] []
                    ]
                , Html.button [ Attr.class "button", Attr.type_ "submit", Attr.disabled (draft == Nothing) ] [ Html.text "Save password" ]
                , if password /= Nothing then
                    Html.button [ Attr.class "button button-quiet", Attr.type_ "button", Events.onClick PasswordCancelled ] [ Html.text "Cancel" ]

                  else
                    Html.text ""
                ]


checkMessage : Check -> String
checkMessage check =
    case check of
        NotChecked ->
            ""

        Checking ->
            "Checking…"

        Checked (Reachable models) ->
            "Connected. The server offers " ++ String.fromInt (List.length models) ++ " model(s)."

        Checked (Unreachable reason) ->
            "Could not reach the server (" ++ reason ++ "). If it is running, it may not accept requests from this page."

        Checked PasswordRefused ->
            "The server was reached but refused the username or password."


{-| The server's models once the connection is checked, and the chosen model in any case.
-}
modelOptions : Assistant -> Check -> List ( String, Maybe String )
modelOptions assistant check =
    let
        offered =
            case check of
                Checked (Reachable models) ->
                    models

                _ ->
                    []

        names =
            if String.isEmpty assistant.model || List.member assistant.model offered then
                offered

            else
                assistant.model :: offered
    in
    ( if List.isEmpty names then
        "Check the connection to see the models"

      else
        "None"
    , Nothing
    )
        :: List.map (\name -> ( name, Just name )) names
