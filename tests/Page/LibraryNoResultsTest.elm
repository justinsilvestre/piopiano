module Page.LibraryNoResultsTest exposing (suite)

import Expect
import Library.Facets as Facets exposing (Condition(..), Facet(..), Selection, Source(..))
import Library.Period exposing (Period(..))
import Page.LibraryNoResults as NoResults
import Test exposing (Test, describe, test)


none : Selection
none =
    Facets.none


nocturneAtGrade2 : Selection
nocturneAtGrade2 =
    { none | search = "nocturne", grade = Just 2 }


suite : Test
suite =
    describe "Page.LibraryNoResults"
        [ describe "explanation"
            [ test "names the search and the grade" <|
                \_ -> NoResults.explanation nocturneAtGrade2 |> Expect.equal "Nothing called \"nocturne\" is at Grade 2."
            , test "names the search alone" <|
                \_ -> NoResults.explanation { none | search = "nocturne" } |> Expect.equal "Nothing is called \"nocturne\"."
            , test "lists several chips with commas and \"and\"" <|
                \_ ->
                    NoResults.explanation { nocturneAtGrade2 | period = Just Baroque, composer = Just "Bach" }
                        |> Expect.equal "Nothing called \"nocturne\" is at Grade 2, from the Baroque period, and by Bach."
            ]
        , describe "startHint"
            [ test "says at which grade the search starts to match" <|
                \_ -> NoResults.startHint nocturneAtGrade2 [ ( 2, 0 ), ( 4, 3 ), ( 6, 2 ) ] |> Expect.equal (Just "Pieces called \"nocturne\" start at Grade 4.")
            , test "gives nothing when no grade is chosen" <|
                \_ -> NoResults.startHint { none | search = "nocturne" } [ ( 4, 3 ) ] |> Expect.equal Nothing
            , test "gives nothing when no grade has matches" <|
                \_ -> NoResults.startHint nocturneAtGrade2 [ ( 2, 0 ), ( 4, 0 ) ] |> Expect.equal Nothing
            ]
        , describe "relaxationLabel"
            [ test "keeps the search at any grade" <|
                \_ -> NoResults.relaxationLabel nocturneAtGrade2 (Chosen GradeFacet) |> Expect.equal "\"nocturne\" at any grade"
            , test "keeps the chips without the search" <|
                \_ -> NoResults.relaxationLabel nocturneAtGrade2 Searched |> Expect.equal "Everything at Grade 2"
            , test "keeps the other chips with any composer" <|
                \_ ->
                    NoResults.relaxationLabel { nocturneAtGrade2 | composer = Just "Chopin" } (Chosen ComposerFacet)
                        |> Expect.equal "\"nocturne\" at Grade 2 by any composer"
            , test "includes pieces with harder passages" <|
                \_ ->
                    NoResults.relaxationLabel { nocturneAtGrade2 | leaveOutHarderPassages = True } LeftOutHarderPassages
                        |> Expect.equal "\"nocturne\" at Grade 2 including pieces with harder passages"
            , test "drops the source" <|
                \_ ->
                    NoResults.relaxationLabel { none | search = "nocturne", source = Just Yours } (Chosen SourceFacet)
                        |> Expect.equal "\"nocturne\" built in or your own"
            ]
        ]
