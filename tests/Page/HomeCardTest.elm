module Page.HomeCardTest exposing (suite)

import Dict
import Expect
import Library.HomeList exposing (HomeList(..))
import Library.PieceFixtures exposing (openedAt, piece)
import Page.HomeCard as HomeCard
import Page.LibraryPieceRow as PieceRow
import Progress.AttemptFixtures exposing (atDay, learn)
import Progress.PieceProgress as PieceProgress
import Test exposing (Test, describe, test)
import Time


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


{-| Noon on the given day, counted from 1 January 1970.
-}
day : Int -> Time.Posix
day number =
    Time.millisToPosix (number * dayMillis + dayMillis // 2)


{-| What the cards look up on day 20, with the piece "melody" practiced on day 19.
-}
found : PieceRow.Context
found =
    { grades = Dict.empty
    , progress = PieceProgress.byPiece [ learn "melody" 0.5 |> atDay 19 ]
    , membership = Dict.empty
    , zone = Time.utc
    , now = day 20
    }


suite : Test
suite =
    describe "Page.HomeCard"
        [ describe "relativeDay"
            [ test "says today" <|
                \_ -> HomeCard.relativeDay Time.utc (day 20) (day 20) |> Expect.equal "Today"
            , test "says yesterday" <|
                \_ -> HomeCard.relativeDay Time.utc (day 20) (day 19) |> Expect.equal "Yesterday"
            , test "counts the days within the last week" <|
                \_ -> HomeCard.relativeDay Time.utc (day 20) (day 17) |> Expect.equal "3 days ago"
            , test "gives the date a week ago or more" <|
                \_ -> HomeCard.relativeDay Time.utc (day 20) (day 13) |> Expect.equal "Jan 14"
            ]
        , describe "dateLine"
            [ test "says when a recently practiced piece was practiced" <|
                \_ -> HomeCard.dateLine found RecentlyPracticed (piece "Melody") |> Expect.equal "Yesterday"
            , test "says when a recently opened piece was opened" <|
                \_ ->
                    HomeCard.dateLine found RecentlyOpened (piece "Waltz" |> openedAt (Time.posixToMillis (day 17)))
                        |> Expect.equal "Opened 3 days ago"
            , test "says when the best score was reached" <|
                \_ -> HomeCard.dateLine found BestScores (piece "Melody") |> Expect.equal "Yesterday"
            ]
        ]
