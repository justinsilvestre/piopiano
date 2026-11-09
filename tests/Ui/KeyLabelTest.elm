module Ui.KeyLabelTest exposing (suite)

import Expect
import Score.Key exposing (ChosenKey(..), Key, Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)
import Ui.KeyLabel as KeyLabel


key : Letter -> Int -> Mode -> Key
key letter alteration mode =
    { tonic = { letter = letter, alteration = alteration }, mode = mode }


suite : Test
suite =
    describe "Ui.KeyLabel"
        [ describe "keyName"
            [ test "names the key the app worked out" <|
                \_ ->
                    KeyLabel.keyName Nothing (Just (key G 0 Major))
                        |> Expect.equal (Just "G major")
            , test "names the key the user chose over the one the app worked out" <|
                \_ ->
                    KeyLabel.keyName (Just (ChoseKey (key E 0 Minor))) (Just (key G 0 Major))
                        |> Expect.equal (Just "E minor")
            , test "says there is no key when the user chose no key" <|
                \_ ->
                    KeyLabel.keyName (Just ChoseNoKey) (Just (key G 0 Major))
                        |> Expect.equal (Just "No key")
            , test "gives nothing when the app found no key and the user chose none" <|
                \_ ->
                    KeyLabel.keyName Nothing Nothing
                        |> Expect.equal Nothing
            ]
        ]
