module Page.LibrarySortMenuTest exposing (suite)

import Expect
import Library.Sort as Sort
import Page.LibrarySortMenu as SortMenu
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.LibrarySortMenu"
        [ describe "sortLabel"
            [ test "says grades go from easiest" <|
                \_ -> SortMenu.sortLabel Sort.Grade |> Expect.equal "Grade, easiest first"
            , test "names other sorts as they are" <|
                \_ -> SortMenu.sortLabel Sort.Title |> Expect.equal "Title"
            ]
        ]
