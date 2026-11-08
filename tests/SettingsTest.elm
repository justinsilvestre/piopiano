module SettingsTest exposing (suite)

import Expect
import Json.Decode as Decode
import Settings
import Settings.Assistant as Assistant
import Test exposing (Test, describe, test)


storedBeforeTheAssistant : String
storedBeforeTheAssistant =
    """{"soundOutput": "synth", "preferredInputs": [], "hearOwnNotes": false, "appearance": "system"}"""


suite : Test
suite =
    describe "Settings"
        [ test "reads settings stored before the assistant existed as having it turned off" <|
            \_ ->
                Decode.decodeString Settings.decoder storedBeforeTheAssistant
                    |> Result.map .assistant
                    |> Expect.equal (Ok Assistant.default)
        , test "reads back the assistant's settings" <|
            \_ ->
                let
                    default =
                        Settings.default

                    settings =
                        { default | assistant = { enabled = True, serverUrl = "/ollama", username = "ana", model = "small", fillNewPieces = True } }
                in
                Settings.encode settings
                    |> Decode.decodeValue Settings.decoder
                    |> Expect.equal (Ok settings)
        , describe "Settings.Assistant.isReady"
            [ test "is false while the assistant is off, even with a server and model" <|
                \_ ->
                    Assistant.isReady { enabled = False, serverUrl = "/ollama", username = "", model = "small", fillNewPieces = True }
                        |> Expect.equal False
            , test "is false without a model" <|
                \_ ->
                    Assistant.isReady { enabled = True, serverUrl = "/ollama", username = "", model = "", fillNewPieces = True }
                        |> Expect.equal False
            ]
        ]
