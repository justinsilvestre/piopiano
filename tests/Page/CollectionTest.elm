module Page.CollectionTest exposing (suite)

import Expect
import Library.Sort exposing (Credit(..))
import Page.Collection as Collection
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.Collection"
        [ describe "creditText"
            [ test "names a shared composer as written" <|
                \_ -> Collection.creditText (ComposedBy "Schumann") |> Expect.equal "Schumann"
            , test "marks a shared arranger with arr." <|
                \_ -> Collection.creditText (ArrangedBy "Bartók") |> Expect.equal "arr. Bartók"
            ]
        ]
