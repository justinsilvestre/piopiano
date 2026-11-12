module Page.LibraryToolbarTest exposing (suite)

import Expect
import Library.Sort as Sort
import Page.LibraryToolbar as Toolbar
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.LibraryToolbar"
        [ describe "sortLabel"
            [ test "says grades go from easiest" <|
                \_ -> Toolbar.sortLabel Sort.Grade |> Expect.equal "Grade, easiest first"
            , test "names other sorts as they are" <|
                \_ -> Toolbar.sortLabel Sort.Title |> Expect.equal "Title"
            ]
        ]
