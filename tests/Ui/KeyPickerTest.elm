module Ui.KeyPickerTest exposing (suite)

import Expect
import Score.Key as Key exposing (ChosenKey(..), Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)
import Ui.KeyPicker as KeyPicker


suite : Test
suite =
    describe "Ui.KeyPicker"
        [ describe "fromValue"
            [ test "reads back every major and minor key from its option" <|
                \_ ->
                    List.map (Just << ChoseKey) Key.choices
                        |> List.map (KeyPicker.toValue >> KeyPicker.fromValue Key.choices)
                        |> Expect.equal (List.map (Just << ChoseKey) Key.choices)
            , test "reads back a choice of no key" <|
                \_ ->
                    KeyPicker.fromValue Key.choices (KeyPicker.toValue (Just ChoseNoKey))
                        |> Expect.equal (Just ChoseNoKey)
            , test "reads the app's own key as no choice" <|
                \_ ->
                    KeyPicker.fromValue Key.choices (KeyPicker.toValue Nothing)
                        |> Expect.equal Nothing
            , test "tells apart keys spelled differently" <|
                \_ ->
                    KeyPicker.fromValue Key.choices "G♭ major"
                        |> Expect.equal (Just (ChoseKey { tonic = { letter = G, alteration = -1 }, mode = Major }))
            ]
        ]
