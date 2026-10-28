module Ui.KeyboardTest exposing (suite)

import Expect
import Test exposing (Test, describe, test)
import Ui.Keyboard as Keyboard


{-| The width of a diagram with a given number of white keys, including its border.
-}
widthOf : Int -> Float
widthOf whiteKeys =
    toFloat whiteKeys * 12 + 2


suite : Test
suite =
    describe "Ui.Keyboard"
        [ describe "diagramWidth"
            [ test "spans only the group of black keys around a single E, from C to E" <|
                \_ ->
                    Keyboard.diagramWidth { targets = [ 52 ], held = [] }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 3)
            , test "spans only the group of black keys around a single A, from F to B" <|
                \_ ->
                    Keyboard.diagramWidth { targets = [ 57 ], held = [] }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 4)
            , test "spans every group a chord reaches into" <|
                \_ ->
                    Keyboard.diagramWidth { targets = [ 64, 67, 71 ], held = [] }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 7)
            ]
        , describe "diagramGrowthLeft"
            [ test "is the width of the keys added below the targets' own range for a low held key" <|
                \_ ->
                    Keyboard.diagramGrowthLeft { targets = [ 52 ], held = [ 45 ] }
                        |> Expect.within (Expect.Absolute 0.01) (4 * 12)
            , test "is zero when no held key lies below that range" <|
                \_ ->
                    Keyboard.diagramGrowthLeft { targets = [ 52 ], held = [ 50, 62 ] }
                        |> Expect.within (Expect.Absolute 0.01) 0
            ]
        ]
