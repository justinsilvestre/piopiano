module Page.LibraryFilterChipTest exposing (suite)

import Expect
import Library.Facets as Facets exposing (Facet(..), Selection, Source(..))
import Library.Period exposing (Period(..))
import Page.LibraryFilterChip as Chip exposing (Chip(..))
import SightReading.PieceGrade as PieceGrade
import Test exposing (Test, describe, test)


none : Selection
none =
    Facets.none


suite : Test
suite =
    describe "Page.LibraryFilterChip"
        [ describe "choose"
            [ test "selects a chip" <|
                \_ -> Chip.choose (PeriodChip Romantic) none |> Expect.equal { none | period = Just Romantic }
            , test "clears a chip that is already selected" <|
                \_ -> Chip.choose (PeriodChip Romantic) { none | period = Just Romantic } |> Expect.equal none
            , test "replaces the choice in the same facet" <|
                \_ -> Chip.choose (GradeChip 4) { none | grade = Just 2 } |> .grade |> Expect.equal (Just 4)
            , test "keeps the choices in other facets" <|
                \_ -> Chip.choose (GradeChip 4) { none | period = Just Baroque } |> .period |> Expect.equal (Just Baroque)
            , test "stops leaving out harder passages when the grade is cleared" <|
                \_ -> Chip.choose (GradeChip 4) { none | grade = Just 4, leaveOutHarderPassages = True } |> Expect.equal none
            , test "keeps leaving out harder passages when the grade is replaced" <|
                \_ -> Chip.choose (GradeChip 5) { none | grade = Just 4, leaveOutHarderPassages = True } |> .leaveOutHarderPassages |> Expect.equal True
            , test "clears the source with All" <|
                \_ -> Chip.choose (SourceChip Nothing) { none | source = Just Yours } |> Expect.equal none
            , test "leaves All selected when it is tapped again" <|
                \_ -> Chip.choose (SourceChip Nothing) none |> Expect.equal none
            ]
        , describe "isChosen"
            [ test "is true for All with no source chosen" <|
                \_ -> Chip.isChosen (SourceChip Nothing) none |> Expect.equal True
            , test "is false for another composer" <|
                \_ -> Chip.isChosen (ComposerChip "Carl Czerny") { none | composer = Just "Ann Lee" } |> Expect.equal False
            ]
        , describe "label"
            [ test "names the initial grade" <|
                \_ -> Chip.label (GradeChip 0) |> Expect.equal "Initial"
            , test "names a grade by its number" <|
                \_ -> Chip.label (GradeChip 3) |> Expect.equal "3"
            , test "names the grade beyond 8" <|
                \_ -> Chip.label (GradeChip PieceGrade.beyond) |> Expect.equal "Beyond 8"
            , test "names the built-in pieces" <|
                \_ -> Chip.label (SourceChip (Just BuiltIn)) |> Expect.equal "Built in"
            ]
        , describe "facetLabel"
            [ test "names a facet with no choice" <|
                \_ -> Chip.facetLabel PeriodFacet none |> Expect.equal "Period"
            , test "names the pieces facet with no choice as All" <|
                \_ -> Chip.facetLabel SourceFacet none |> Expect.equal "All"
            , test "names the chosen grade" <|
                \_ -> Chip.facetLabel GradeFacet { none | grade = Just 4 } |> Expect.equal "Grade 4"
            , test "names the chosen composer by family name" <|
                \_ -> Chip.facetLabel ComposerFacet { none | composer = Just "Johann Sebastian Bach" } |> Expect.equal "Bach"
            ]
        , describe "summary"
            [ test "counts pieces and collections" <|
                \_ -> Chip.summary { pieces = 38, collections = 9 } |> Expect.equal "38 pieces in 9 collections"
            , test "uses the singular forms" <|
                \_ -> Chip.summary { pieces = 1, collections = 1 } |> Expect.equal "1 piece in 1 collection"
            , test "leaves out no collections" <|
                \_ -> Chip.summary { pieces = 5, collections = 0 } |> Expect.equal "5 pieces"
            , test "separates thousands" <|
                \_ -> Chip.summary { pieces = 1008, collections = 0 } |> Expect.equal "1,008 pieces"
            ]
        , describe "showLabel"
            [ test "says how many pieces match" <|
                \_ -> Chip.showLabel 38 |> Expect.equal "Show 38 pieces"
            , test "uses the singular form" <|
                \_ -> Chip.showLabel 1 |> Expect.equal "Show 1 piece"
            ]
        , describe "accessibleName"
            [ test "adds the count of pieces to the chip's words" <|
                \_ -> Chip.accessibleName "Romantic" 306 |> Expect.equal "Romantic, 306 pieces"
            , test "uses the singular form" <|
                \_ -> Chip.accessibleName "Initial" 1 |> Expect.equal "Initial, 1 piece"
            ]
        , describe "thousands"
            [ test "leaves small numbers alone" <|
                \_ -> Chip.thousands 999 |> Expect.equal "999"
            , test "separates every three digits" <|
                \_ -> Chip.thousands 1234567 |> Expect.equal "1,234,567"
            ]
        , describe "shortName"
            [ test "is the family name" <|
                \_ -> Chip.shortName "Johann Sebastian Bach" |> Expect.equal "Bach"
            , test "is the whole name when it is not a person's" <|
                \_ -> Chip.shortName "Traditional" |> Expect.equal "Traditional"
            ]
        , describe "composerLabels"
            [ test "names composers by family name" <|
                \_ -> Chip.composerLabels [ "Johann Sebastian Bach", "Edvard Grieg" ] |> Expect.equal [ "Bach", "Grieg" ]
            , test "lists composers who share a family name in full" <|
                \_ ->
                    Chip.composerLabels [ "Johann Sebastian Bach", "Carl Philipp Emanuel Bach", "Edvard Grieg" ]
                        |> Expect.equal [ "Bach, Johann Sebastian", "Bach, Carl Philipp Emanuel", "Grieg" ]
            ]
        ]
