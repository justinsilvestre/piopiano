module Ui.KeyboardTest exposing (suite)

import Expect
import Test exposing (Test, describe, test)
import Ui.Keyboard as Keyboard


suite : Test
suite =
    describe "Ui.Keyboard.diagramWidth"
        [ test "spans whole groups of black keys, so that a single E shows a full octave from C" <|
            \_ ->
                Keyboard.diagramWidth { targets = [ 52 ], held = [] }
                    |> Expect.within (Expect.Absolute 0.01) (7 * 12 + 2)
        , test "takes in the next group when the keys around an A reach past B" <|
            \_ ->
                Keyboard.diagramWidth { targets = [ 57 ], held = [] }
                    |> Expect.within (Expect.Absolute 0.01) (7 * 12 + 2)
        ]
