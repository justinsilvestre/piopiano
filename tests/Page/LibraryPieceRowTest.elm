module Page.LibraryPieceRowTest exposing (suite)

import Calendar
import Expect
import Library.Genre exposing (Genre(..))
import Library.Period exposing (Period(..))
import Library.PieceFixtures exposing (arrangedBy, by, inGenre, inPeriod, openedAt, piece)
import Page.LibraryPieceRow as PieceRow
import Progress.PieceProgress exposing (PieceProgress)
import Test exposing (Test, describe, test)
import Time


suite : Test
suite =
    describe "Page.LibraryPieceRow"
        [ describe "people"
            [ test "names the composer" <|
                \_ -> PieceRow.people (piece "Gymnopédie" |> by "Satie") |> Expect.equal "Satie"
            , test "adds the arranger after the composer" <|
                \_ -> PieceRow.people (piece "Scarborough Fair" |> by "trad." |> arrangedBy "Hale") |> Expect.equal "trad., arr. Hale"
            , test "names the arranger alone when there is no composer" <|
                \_ -> PieceRow.people (piece "Theme" |> arrangedBy "Hale") |> Expect.equal "arr. Hale"
            ]
        , describe "details"
            [ test "joins the place, genre, and period" <|
                \_ ->
                    PieceRow.details (Just "Album for the Young") (piece "Melody" |> inGenre Classical |> inPeriod Romantic)
                        |> Expect.equal "Album for the Young · Classical · Romantic"
            , test "names the period only once when it matches the genre" <|
                \_ ->
                    PieceRow.details Nothing (piece "Sonatina" |> inGenre Classical |> inPeriod ClassicalPeriod)
                        |> Expect.equal "Classical"
            , test "leaves out what is not known" <|
                \_ -> PieceRow.details Nothing (piece "Rag" |> inGenre Jazz) |> Expect.equal "Jazz"
            ]
        , describe "whenParts"
            [ test "gives the practice time and the day of the last practice" <|
                \_ ->
                    PieceRow.whenParts Time.utc (day 12) (Just (practiced (day 11))) (piece "Melody")
                        |> Expect.equal [ "1 min", "Yesterday" ]
            , test "says when an unpracticed piece was opened" <|
                \_ ->
                    PieceRow.whenParts Time.utc (day 12) Nothing (piece "Melody" |> openedAt (Time.posixToMillis (day 3)))
                        |> Expect.equal [ "Opened Nov 3" ]
            , test "says opened today in lower case" <|
                \_ ->
                    PieceRow.whenParts Time.utc (day 12) Nothing (piece "Melody" |> openedAt (Time.posixToMillis (day 12)))
                        |> Expect.equal [ "Opened today" ]
            , test "gives nothing for a piece never opened" <|
                \_ -> PieceRow.whenParts Time.utc (day 12) Nothing (piece "Melody") |> Expect.equal []
            ]
        ]


{-| Noon on a day of November 2026, in UTC.
-}
day : Int -> Time.Posix
day number =
    Time.millisToPosix ((Calendar.dayNumber ( 2026, 11, number ) * 24 + 12) * 3600000)


practiced : Time.Posix -> PieceProgress
practiced at =
    { lastPracticedAt = at, scores = { learn = Nothing, perform = Nothing }, best = Nothing, practiceMs = 90000 }
