module Ui.FormatTest exposing (suite)

import Expect
import Test exposing (Test, describe, test)
import Ui.Format as Format


suite : Test
suite =
    describe "Ui.Format"
        [ describe "percentOrDash"
            [ test "rounds a share to a whole percentage" <|
                \_ -> Format.percentOrDash (Just 0.756) |> Expect.equal "76%"
            , test "gives an en dash when there is no share" <|
                \_ -> Format.percentOrDash Nothing |> Expect.equal "–"
            ]
        , describe "quantity"
            [ test "uses the singular for one" <|
                \_ -> Format.quantity 1 "piece" "pieces" |> Expect.equal "1 piece"
            , test "uses the plural for several" <|
                \_ -> Format.quantity 3 "piece" "pieces" |> Expect.equal "3 pieces"
            , test "uses the plural for none" <|
                \_ -> Format.quantity 0 "piece" "pieces" |> Expect.equal "0 pieces"
            ]
        ]
