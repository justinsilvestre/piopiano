module Ui.KeyboardDiagramTest exposing (suite)

import Expect
import Test exposing (Test, describe, test)
import Ui.KeyboardDiagram as KeyboardDiagram


{-| The width of a diagram with a given number of white keys, including its border.
-}
widthOf : Int -> Float
widthOf whiteKeys =
    toFloat whiteKeys * 12 + 2


suite : Test
suite =
    describe "Ui.KeyboardDiagram"
        [ describe "width"
            [ test "spans only the group of black keys around a single E, from C to E" <|
                \_ ->
                    KeyboardDiagram.width { targets = [ 52 ], held = [], growsUpward = True }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 3)
            , test "spans only the group of black keys around a single A, from F to B" <|
                \_ ->
                    KeyboardDiagram.width { targets = [ 57 ], held = [], growsUpward = True }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 4)
            , test "spans every group a chord reaches into" <|
                \_ ->
                    KeyboardDiagram.width { targets = [ 64, 67, 71 ], held = [], growsUpward = True }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 7)
            ]
        , describe "when a diagram may not grow upward"
            [ test "keeps its width when a key above its range is held" <|
                \_ ->
                    KeyboardDiagram.width { targets = [ 52 ], held = [ 57 ], growsUpward = False }
                        |> Expect.within (Expect.Absolute 0.01) (widthOf 3)
            , test "reports a held key above its range" <|
                \_ ->
                    KeyboardDiagram.isHeldAbove { targets = [ 52 ], held = [ 57 ], growsUpward = False }
                        |> Expect.equal True
            , test "does not report a held key it already shows" <|
                \_ ->
                    KeyboardDiagram.isHeldAbove { targets = [ 52 ], held = [ 50 ], growsUpward = False }
                        |> Expect.equal False
            ]
        , describe "growthLeft"
            [ test "is the width of the keys added below the targets' own range for a low held key" <|
                \_ ->
                    KeyboardDiagram.growthLeft { targets = [ 52 ], held = [ 45 ], growsUpward = True }
                        |> Expect.within (Expect.Absolute 0.01) (4 * 12)
            , test "is zero when no held key lies below that range" <|
                \_ ->
                    KeyboardDiagram.growthLeft { targets = [ 52 ], held = [ 50, 62 ], growsUpward = True }
                        |> Expect.within (Expect.Absolute 0.01) 0
            ]
        ]
