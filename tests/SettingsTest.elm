module SettingsTest exposing (suite)

import Expect
import Json.Decode as Decode
import Library.HomeList exposing (HomeList(..))
import Settings exposing (SuggestionGrade(..))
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
        , test "reads settings stored before the Home list choice as recently practiced" <|
            \_ ->
                Decode.decodeString Settings.decoder storedBeforeTheAssistant
                    |> Result.map .homeList
                    |> Expect.equal (Ok RecentlyPracticed)
        , test "reads settings stored before the suggestion grade as worked out" <|
            \_ ->
                Decode.decodeString Settings.decoder storedBeforeTheAssistant
                    |> Result.map .suggestionGrade
                    |> Expect.equal (Ok WorkedOut)
        , test "reads an unknown suggestion grade as worked out" <|
            \_ ->
                Decode.decodeString Settings.decoder """{"soundOutput": "synth", "hearOwnNotes": false, "appearance": "system", "suggestionGrade": "lots"}"""
                    |> Result.map .suggestionGrade
                    |> Expect.equal (Ok WorkedOut)
        , test "reads back the Home list choice and a chosen suggestion grade" <|
            \_ ->
                let
                    default =
                        Settings.default

                    settings =
                        { default | homeList = BestScores, suggestionGrade = ChosenGrade 4 }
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
