module Ui.FormatTest exposing (suite)

import Expect
import Test exposing (Test, describe, test)
import Ui.Format as Format


suite : Test
suite =
    describe "Ui.Format.percentOrDash"
        [ test "rounds a share to a whole percentage" <|
            \_ -> Format.percentOrDash (Just 0.756) |> Expect.equal "76%"
        , test "gives an en dash when there is no share" <|
            \_ -> Format.percentOrDash Nothing |> Expect.equal "–"
        ]
