module Page.LibraryFiltersTest exposing (suite)

import Expect
import Html.Attributes as Attr
import Library.Facets as Facets exposing (Facet(..), Selection, Source(..))
import Library.Period exposing (Period(..))
import Page.LibraryFilterChip exposing (Chip(..))
import Page.LibraryFilters as LibraryFilters exposing (Model, Options)
import Page.LibraryFiltersModel exposing (Msg(..), Panel(..))
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector


none : Selection
none =
    Facets.none


withOpen : Panel -> Model
withOpen panel =
    { open = Just panel, composerSearch = "", swipeStart = Nothing }


swiped : Float -> Model
swiped distance =
    withOpen (Sheet PeriodFacet)
        |> LibraryFilters.update (SwipeStarted 100) none
        |> Tuple.first
        |> LibraryFilters.update (SwipeEnded (100 + distance)) none
        |> Tuple.first


options : Options
options =
    { counts =
        { sources = [ ( Nothing, 1008 ), ( Just Yours, 0 ), ( Just BuiltIn, 1008 ) ]
        , grades = [ ( 0, 78 ), ( 1, 0 ) ]
        , periods = [ ( Baroque, 168 ) ]
        , genres = []
        , composers = List.map (\index -> ( "Composer " ++ String.fromInt index, 10 - index )) (List.range 1 9)
        }
    , summary = { pieces = 38, collections = 9 }
    , hiddenForUnknownGrade = 0
    , withSourceFacet = True
    }


rendered : Selection -> Query.Single LibraryFilters.Msg
rendered selection =
    LibraryFilters.view options selection LibraryFilters.init |> Query.fromHtml


rows : Selection -> Query.Single LibraryFilters.Msg
rows selection =
    rendered selection |> Query.find [ Selector.class "filter-rows" ]


suite : Test
suite =
    describe "Page.LibraryFilters"
        [ updateTests
        , viewTests
        ]


viewTests : Test
viewTests =
    describe "view"
        [ test "separates thousands in counts" <|
            \_ -> rows none |> Query.has [ Selector.text "1,008" ]
        , test "disables a chip that would leave nothing" <|
            \_ ->
                rows none
                    |> Query.findAll [ Selector.class "filter-chip", Selector.disabled True ]
                    |> Query.count (Expect.equal 2)
        , test "marks the selected chip as pressed" <|
            \_ ->
                rows { none | period = Just Baroque }
                    |> Query.find [ Selector.attribute (Attr.attribute "aria-pressed" "true"), Selector.containing [ Selector.text "Baroque" ] ]
                    |> Query.has [ Selector.class "filter-chip" ]
        , test "offers the A–Z list after the most common composers" <|
            \_ -> rows none |> Query.has [ Selector.text "All 9 composers" ]
        , test "adds a selected composer outside the most common to the composer row" <|
            \_ ->
                rows { none | composer = Just "Composer 9" }
                    |> Query.find [ Selector.attribute (Attr.attribute "aria-label" "Composer") ]
                    |> Query.findAll [ Selector.attribute (Attr.attribute "aria-pressed" "true") ]
                    |> Query.count (Expect.equal 1)
        , test "shows no summary with nothing chosen" <|
            \_ -> rows none |> Query.hasNot [ Selector.text "38 pieces in 9 collections" ]
        , test "shows the summary once something is chosen" <|
            \_ -> rows { none | grade = Just 0 } |> Query.has [ Selector.text "38 pieces in 9 collections" ]
        , test "offers to leave out harder passages once a grade is chosen" <|
            \_ -> rows { none | grade = Just 0 } |> Query.has [ Selector.text "Leave out pieces with harder passages" ]
        , test "labels a chosen facet on phones" <|
            \_ -> rendered { none | grade = Just 4 } |> Query.find [ Selector.class "filter-bar" ] |> Query.has [ Selector.text "Grade 4" ]
        ]


updateTests : Test
updateTests =
    describe "update"
        [ describe "when a chip is pressed"
            [ test "returns the new selection" <|
                \_ ->
                    LibraryFilters.update (ChipPressed (PeriodChip Baroque)) none LibraryFilters.init
                        |> Tuple.second
                        |> Expect.equal (Just { none | period = Just Baroque })
            , test "keeps a sheet open" <|
                \_ ->
                    LibraryFilters.update (ChipPressed (PeriodChip Baroque)) none (withOpen (Sheet PeriodFacet))
                        |> Tuple.first
                        |> .open
                        |> Expect.equal (Just (Sheet PeriodFacet))
            ]
        , describe "when a composer is picked from the A–Z list"
            [ test "selects the composer" <|
                \_ ->
                    LibraryFilters.update (ComposerPicked "Erik Satie") none (withOpen ComposerList)
                        |> Tuple.second
                        |> Expect.equal (Just { none | composer = Just "Erik Satie" })
            , test "closes the list" <|
                \_ ->
                    LibraryFilters.update (ComposerPicked "Erik Satie") none (withOpen ComposerList)
                        |> Tuple.first
                        |> .open
                        |> Expect.equal Nothing
            ]
        , describe "when Clear all is pressed"
            [ test "clears everything" <|
                \_ ->
                    LibraryFilters.update ClearAllPressed { none | grade = Just 3, search = "waltz" } LibraryFilters.init
                        |> Tuple.second
                        |> Expect.equal (Just none)
            ]
        , describe "when the A–Z list is toggled"
            [ test "opens it with an empty search" <|
                \_ ->
                    LibraryFilters.update ComposerListToggled none { open = Nothing, composerSearch = "gr", swipeStart = Nothing }
                        |> Tuple.first
                        |> Expect.equal (withOpen ComposerList)
            , test "closes it when it is open" <|
                \_ ->
                    LibraryFilters.update ComposerListToggled none (withOpen ComposerList)
                        |> Tuple.first
                        |> .open
                        |> Expect.equal Nothing
            ]
        , describe "when a sheet is swiped"
            [ test "closes it after a long swipe down" <|
                \_ -> swiped 80 |> .open |> Expect.equal Nothing
            , test "keeps it open after a short swipe" <|
                \_ -> swiped 30 |> .open |> Expect.equal (Just (Sheet PeriodFacet))
            , test "keeps it open after a swipe up" <|
                \_ -> swiped -80 |> .open |> Expect.equal (Just (Sheet PeriodFacet))
            ]
        ]
