module Page.LibraryCollectionCardTest exposing (suite)

import Expect
import Library.Genre exposing (Genre(..))
import Page.LibraryCollectionCard as CollectionCard
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.LibraryCollectionCard"
        [ describe "gradeRange"
            [ test "spans the easiest to the hardest grade" <|
                \_ -> CollectionCard.gradeRange [ 2, 0, 4 ] |> Expect.equal (Just "Initial to Grade 4")
            , test "names one grade when all are the same" <|
                \_ -> CollectionCard.gradeRange [ 3, 3 ] |> Expect.equal (Just "Grade 3")
            , test "gives nothing when no grade is known" <|
                \_ -> CollectionCard.gradeRange [] |> Expect.equal Nothing
            ]
        , describe "genresText"
            [ test "lists the genres" <|
                \_ -> CollectionCard.genresText [ Folk, Classical ] |> Expect.equal (Just "Folk, Classical")
            , test "gives nothing when no genre is known" <|
                \_ -> CollectionCard.genresText [] |> Expect.equal Nothing
            ]
        , describe "progressText"
            [ describe "with nothing chosen"
                [ test "counts the pieces and those practiced" <|
                    \_ -> CollectionCard.progressText False { total = 19, matching = 19, practiced = 4 } |> Expect.equal "19 pieces · 4 practiced"
                , test "says not started before any is practiced" <|
                    \_ -> CollectionCard.progressText False { total = 28, matching = 28, practiced = 0 } |> Expect.equal "28 pieces · not started"
                ]
            , describe "with chips chosen"
                [ test "counts the matching pieces out of all" <|
                    \_ -> CollectionCard.progressText True { total = 19, matching = 5, practiced = 1 } |> Expect.equal "5 of 19 match · 1 practiced"
                , test "says none practiced before any match is practiced" <|
                    \_ -> CollectionCard.progressText True { total = 19, matching = 5, practiced = 0 } |> Expect.equal "5 of 19 match · none practiced"
                ]
            ]
        , describe "moreText"
            [ test "counts the pieces after the previews" <|
                \_ -> CollectionCard.moreText False { total = 19, matching = 19, practiced = 0 } 3 |> Expect.equal "Open collection (16 more)"
            , test "opens the collection plainly when every piece is previewed" <|
                \_ -> CollectionCard.moreText False { total = 2, matching = 2, practiced = 0 } 2 |> Expect.equal "Open collection"
            , test "counts the other matches when chips are chosen" <|
                \_ -> CollectionCard.moreText True { total = 19, matching = 6, practiced = 0 } 3 |> Expect.equal "Show the 3 other matches"
            , test "names a single other match" <|
                \_ -> CollectionCard.moreText True { total = 19, matching = 4, practiced = 0 } 3 |> Expect.equal "Show the other match"
            ]
        ]
