module Page.LibraryPiecePreviewTest exposing (suite)

import Expect
import Library.PieceFixtures exposing (by, piece)
import Page.LibraryPiecePreview as PiecePreview
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.LibraryPiecePreview"
        [ describe "byline"
            [ test "names the composer before the grade" <|
                \_ ->
                    PiecePreview.byline True (Just { grade = 3, harderPassage = Nothing }) (piece "Melody" |> by "Robert Schumann")
                        |> Expect.equal "Robert Schumann · Grade 3"
            , test "leaves out the composer the collection is credited to" <|
                \_ ->
                    PiecePreview.byline False (Just { grade = 3, harderPassage = Nothing }) (piece "Melody" |> by "Robert Schumann")
                        |> Expect.equal "Grade 3"
            , test "gives only the grade for a piece without a composer" <|
                \_ -> PiecePreview.byline True (Just { grade = 0, harderPassage = Nothing }) (piece "Melody") |> Expect.equal "Initial"
            ]
        ]
