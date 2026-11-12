module Progress.PracticeDaysTest exposing (suite)

import Calendar exposing (Day)
import Expect
import Progress.AttemptFixtures exposing (atDay, learn, onSection, perform)
import Progress.PracticeDays as PracticeDays exposing (PracticeDays)
import Scales.Attempt
import Scales.AttemptFixtures exposing (scaleC)
import Set
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import Test exposing (Test, describe, test)
import Time


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


{-| A sight-reading attempt of the given kind at noon UTC on the given day, counted from 1 January 1970.
-}
exerciseOn : Kind -> Int -> ExerciseAttempt
exerciseOn kind dayCount =
    { id = "e"
    , exerciseId = "x"
    , kind = kind
    , notes = 1
    , timing = Just 1
    , flow = 1
    , patternResults = []
    , tempoBpm = 60
    , startedAt = Time.millisToPosix (dayCount * dayMillis + dayMillis // 2)
    , durationMs = 1000
    }


scaleOn : Int -> Scales.Attempt.Attempt
scaleOn dayCount =
    Scales.AttemptFixtures.attempt Scales.Attempt.Daily scaleC (dayCount * dayMillis + dayMillis // 2) 1


day : Int -> Day
day =
    Calendar.fromDayNumber


playedOn : List Int -> PracticeDays
playedOn numbers =
    { sightReading = Set.empty, playing = Set.fromList (List.map day numbers) }


suite : Test
suite =
    describe "Progress.PracticeDays"
        [ describe "sightReadingDays"
            [ test "includes a day on which the daily goal was met" <|
                \_ ->
                    PracticeDays.sightReadingDays Time.utc 2 [ exerciseOn Daily 3, exerciseOn Extra 3 ]
                        |> Expect.equal (Set.singleton (day 3))
            , test "leaves out a day on which the daily goal was not met" <|
                \_ ->
                    PracticeDays.sightReadingDays Time.utc 2 [ exerciseOn Daily 3, exerciseOn Daily 4 ]
                        |> Expect.equal Set.empty
            , test "leaves out placement attempts" <|
                \_ ->
                    PracticeDays.sightReadingDays Time.utc 1 [ exerciseOn Placement 3 ]
                        |> Expect.equal Set.empty
            , test "treats a daily goal below 1 as 1" <|
                \_ ->
                    PracticeDays.sightReadingDays Time.utc 0 [ exerciseOn LevelCheck 3 ]
                        |> Expect.equal (Set.singleton (day 3))
            ]
        , describe "playingDays"
            [ test "includes the days of piece attempts in either mode and on any section" <|
                \_ ->
                    PracticeDays.playingDays Time.utc [ learn "a" 0.5 |> atDay 2, perform "a" 0.5 |> onSection "s" |> atDay 5 ] []
                        |> Expect.equal (Set.fromList [ day 2, day 5 ])
            , test "includes the days of scale attempts" <|
                \_ ->
                    PracticeDays.playingDays Time.utc [] [ scaleOn 7 ]
                        |> Expect.equal (Set.singleton (day 7))
            ]
        , describe "kindsOn"
            [ test "tells which kinds of practice happened on a day" <|
                \_ ->
                    PracticeDays.kindsOn (day 3) { sightReading = Set.singleton (day 3), playing = Set.empty }
                        |> Expect.equal { sightReading = True, playing = False }
            ]
        , describe "hasAny"
            [ test "is false before any practice" <|
                \_ ->
                    PracticeDays.hasAny (playedOn [])
                        |> Expect.equal False
            , test "is true after a day of sight-reading" <|
                \_ ->
                    PracticeDays.hasAny { sightReading = Set.singleton (day 3), playing = Set.empty }
                        |> Expect.equal True
            ]
        , describe "streak"
            [ test "counts consecutive days ending today" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [ 7, 8, 9, 10 ])
                        |> .current
                        |> Expect.equal 4
            , test "counts consecutive days ending yesterday when today has no practice yet" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [ 8, 9 ])
                        |> .current
                        |> Expect.equal 2
            , test "is broken by a day without practice before yesterday" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [ 7, 8 ])
                        |> .current
                        |> Expect.equal 0
            , test "counts a day with either kind of practice" <|
                \_ ->
                    PracticeDays.streak (day 10) { sightReading = Set.singleton (day 9), playing = Set.singleton (day 10) }
                        |> .current
                        |> Expect.equal 2
            , test "gives the longest run ever as the best" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [ 1, 2, 3, 5, 9, 10 ])
                        |> .best
                        |> Expect.equal 3
            , test "gives no best before any practice" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [])
                        |> .best
                        |> Expect.equal 0
            , test "says whether today has practice" <|
                \_ ->
                    PracticeDays.streak (day 10) (playedOn [ 9 ])
                        |> .practicedToday
                        |> Expect.equal False
            ]
        ]
