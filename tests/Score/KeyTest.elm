module Score.KeyTest exposing (suite)

import Expect
import Json.Decode as Decode
import Score.Key as Key exposing (ChosenKey(..), Key, Letter(..))
import Score.KeySignature exposing (Mode(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Score.Key"
        [ isSameKeyTests
        , storageTests
        ]


isSameKeyTests : Test
isSameKeyTests =
    describe "isSameKey"
        [ test "counts enharmonic spellings as the same key" <|
            \_ ->
                Key.isSameKey (key F 1 Major) (key G -1 Major)
                    |> Expect.equal True
        , test "tells apart keys with the same tonic and different modes" <|
            \_ ->
                Key.isSameKey (key F 1 Major) (key F 1 Minor)
                    |> Expect.equal False
        ]


storageTests : Test
storageTests =
    describe "encodeChosen and chosenDecoder"
        [ test "round-trip a chosen key" <|
            \_ ->
                roundTrip (ChoseKey (key F 1 Major))
                    |> Expect.equal (Ok (ChoseKey (key F 1 Major)))
        , test "round-trip a choice of no key" <|
            \_ ->
                roundTrip ChoseNoKey
                    |> Expect.equal (Ok ChoseNoKey)
        ]


roundTrip : ChosenKey -> Result Decode.Error ChosenKey
roundTrip chosen =
    Decode.decodeValue Key.chosenDecoder (Key.encodeChosen chosen)


key : Letter -> Int -> Mode -> Key
key letter alteration mode =
    { tonic = { letter = letter, alteration = alteration }, mode = mode }
