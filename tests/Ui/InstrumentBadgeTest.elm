module Ui.InstrumentBadgeTest exposing (suite)

import Expect
import Midi
import Test exposing (Test, describe, test)
import Ui.InstrumentBadge as InstrumentBadge


connected : List String -> Midi.State
connected names =
    let
        unavailable =
            Midi.unavailable
    in
    { unavailable | supported = True, inputs = List.map device names }


device : String -> Midi.Device
device name =
    { id = "id-" ++ name, name = name }


suite : Test
suite =
    describe "Ui.InstrumentBadge"
        [ describe "toggle"
            [ test "opens a closed menu" <|
                \_ ->
                    InstrumentBadge.toggle InstrumentBadge.closed
                        |> .open
                        |> Expect.equal True
            , test "forgets the new inputs once an open menu is closed" <|
                \_ ->
                    InstrumentBadge.toggle { open = True, unseen = [ device "Pads" ] }
                        |> .unseen
                        |> Expect.equal []
            ]
        , describe "inputsChanged"
            [ test "points out an input the user has never chosen" <|
                \_ ->
                    InstrumentBadge.inputsChanged [ "Piano" ] (connected [ "Piano" ]) (connected [ "Piano", "Pads" ]) InstrumentBadge.closed
                        |> .unseen
                        |> Expect.equal [ device "Pads" ]
            , test "does not point out an input the user has chosen before" <|
                \_ ->
                    InstrumentBadge.inputsChanged [ "Piano" ] (connected []) (connected [ "Piano" ]) InstrumentBadge.closed
                        |> .unseen
                        |> Expect.equal []
            , test "forgets a new input once it is disconnected" <|
                \_ ->
                    InstrumentBadge.inputsChanged [] (connected [ "Pads" ]) (connected []) { open = False, unseen = [ device "Pads" ] }
                        |> .unseen
                        |> Expect.equal []
            ]
        ]
