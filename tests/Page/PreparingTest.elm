module Page.PreparingTest exposing (suite)

import Expect
import Page.Preparing as Preparing
import Test exposing (Test, describe, test)


waiting : List { id : String, title : String }
waiting =
    [ { id = "a", title = "Air" }, { id = "b", title = "Bourrée" } ]


suite : Test
suite =
    describe "Page.Preparing.progress"
        [ test "names the piece being analysed and counts every waiting piece" <|
            \_ ->
                Preparing.progress (Just "b") waiting
                    |> Expect.equal (Just { current = "Bourrée", left = 2 })
        , test "names the first waiting piece while none is being analysed yet" <|
            \_ ->
                Preparing.progress Nothing waiting
                    |> Expect.equal (Just { current = "Air", left = 2 })
        , test "gives nothing when no piece is waiting" <|
            \_ ->
                Preparing.progress Nothing []
                    |> Expect.equal Nothing
        ]
