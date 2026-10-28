module MidiTest exposing (suite)

import Expect
import Midi
import Test exposing (Test, describe, test)


connected : List String -> Midi.State
connected names =
    let
        unavailable =
            Midi.unavailable
    in
    { unavailable | supported = True, inputs = List.map (\name -> { id = "id-" ++ name, name = name }) names }


suite : Test
suite =
    describe "Midi"
        [ describe "preferredInput"
            [ test "picks the connected input chosen most recently" <|
                \_ ->
                    Midi.preferredInput [ "Piano", "Pads" ] (connected [ "Pads", "Piano" ])
                        |> Maybe.map .name
                        |> Expect.equal (Just "Piano")
            , test "skips chosen inputs that are not connected" <|
                \_ ->
                    Midi.preferredInput [ "Piano", "Pads" ] (connected [ "Synth", "Pads" ])
                        |> Maybe.map .name
                        |> Expect.equal (Just "Pads")
            , test "falls back to the first connected input" <|
                \_ ->
                    Midi.preferredInput [ "Piano" ] (connected [ "Synth", "Pads" ])
                        |> Maybe.map .name
                        |> Expect.equal (Just "Synth")
            ]
        , describe "newInputs"
            [ test "lists inputs that were not connected before" <|
                \_ ->
                    Midi.newInputs (connected [ "Piano" ]) (connected [ "Piano", "Pads" ])
                        |> List.map .name
                        |> Expect.equal [ "Pads" ]
            ]
        ]
