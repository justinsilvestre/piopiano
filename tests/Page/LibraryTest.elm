module Page.LibraryTest exposing (suite)

import Expect
import Library.Facets as Facets
import Library.Sort as Sort
import Page.Library as Library exposing (Effect(..), History(..))
import Page.LibraryFilterChip exposing (Chip(..))
import Page.LibraryFiltersModel as FiltersModel
import Page.LibraryModel as LibraryModel exposing (Msg(..))
import Route exposing (LibraryQuery)
import Test exposing (Test, describe, test)


query : LibraryQuery
query =
    Route.defaultQuery


byTitle : LibraryQuery
byTitle =
    { query | sort = Sort.Title }


effectsOf : Msg -> List Effect
effectsOf msg =
    Library.update query msg Library.init |> (\( _, _, effects ) -> effects)


modelAfter : List Msg -> Library.Model
modelAfter msgs =
    List.foldl (\msg model -> Library.update query msg model |> (\( next, _, _ ) -> next)) Library.init msgs


suite : Test
suite =
    describe "Page.Library"
        [ describe "update"
            [ test "pushes the query a chip chooses" <|
                \_ ->
                    effectsOf (FiltersMsg (FiltersModel.ChipPressed (GradeChip 2)))
                        |> Expect.equal [ Navigate { query | selection = Facets.none |> (\none -> { none | grade = Just 2 }) } Push ]
            , test "pushes a chosen sort" <|
                \_ -> effectsOf (QueryChosen byTitle) |> Expect.equal [ Navigate byTitle Push ]
            , test "closes the sort menu once a sort is chosen" <|
                \_ -> (modelAfter [ SortMenuToggled, QueryChosen byTitle ]).sortMenuOpen |> Expect.equal False
            ]
        , describe "paging"
            [ test "shows another page for the same query" <|
                \_ -> LibraryModel.pagesShown query (modelAfter [ MorePressed query, MorePressed query ]) |> Expect.equal 3
            , test "starts again at one page for another query" <|
                \_ -> LibraryModel.pagesShown byTitle (modelAfter [ MorePressed query ]) |> Expect.equal 1
            ]
        ]
