module Page.SightReadingSummaryTest exposing (suite)

import Calendar
import Expect
import Library.Piece exposing (Piece)
import Library.PieceFixtures as PieceFixtures
import Page.SightReadingSummary as Summary
import Score.Hand exposing (Hand(..))
import SightReading.Exercise exposing (Adaptation(..), Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import SightReading.Standing exposing (Standing(..))
import Test exposing (Test, describe, test)
import Time


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


{-| 2026-11-08 at 09:00 UTC.
-}
now : Time.Posix
now =
    Time.millisToPosix (1794128400 * 1000)


exercise : String -> Exercise
exercise id =
    { id = id, pieceId = "p", firstMeasure = 0, lastMeasure = 3, adaptations = [], level = 1, patternIds = [], tempoBpm = 80, musicXml = "", createdAt = Time.millisToPosix 0 }


withMeasures : Int -> Exercise
withMeasures count =
    { id = "e", pieceId = "p", firstMeasure = 0, lastMeasure = 3, adaptations = [], level = 1, patternIds = [], tempoBpm = 80, musicXml = "<score-partwise><part id=\"P1\">" ++ String.repeat count "<measure number=\"1\"/>" ++ "</part></score-partwise>", createdAt = Time.millisToPosix 0 }


{-| A daily attempt at exercise "e", started the given number of days before `now`, with the given notes score.
-}
attempt : Kind -> Int -> Float -> ExerciseAttempt
attempt kind daysAgo notes =
    { id = String.fromInt daysAgo
    , exerciseId = "e"
    , kind = kind
    , notes = notes
    , timing = Just 0.5
    , flow = 1
    , patternResults = []
    , tempoBpm = 80
    , startedAt = Time.millisToPosix (Time.posixToMillis now - daysAgo * dayMillis)
    , durationMs = 1000
    }


untimed : ExerciseAttempt -> ExerciseAttempt
untimed base =
    { base | timing = Nothing }


{-| The days of a calendar that have exercises, each with its count.
-}
doneCounts : List (List Summary.Day) -> List ( Calendar.Day, Int )
doneCounts weeks =
    List.concat weeks
        |> List.filter (\day -> day.done > 0)
        |> List.map (\day -> ( day.day, day.done ))


{-| The piece that the exercises come from.
-}
piece : Piece
piece =
    let
        sonatina =
            PieceFixtures.piece "Sonatina" |> PieceFixtures.by "Clementi"
    in
    { sonatina | id = "p" }


today : Calendar.Day
today =
    ( 2026, 11, 8 )


suite : Test
suite =
    describe "Page.SightReadingSummary"
        [ describe "sourceText"
            [ test "names the written measures of an excerpt that keeps all of them" <|
                \_ ->
                    Summary.sourceText [] (withMeasures 4)
                        |> Expect.equal "Deleted piece, measures 1–4"
            , test "starts after a dropped pickup of rests" <|
                \_ ->
                    Summary.sourceText [] (withMeasures 3)
                        |> Expect.equal "Deleted piece, measures 2–4"
            , test "names the written measures when the excerpt has no music" <|
                \_ ->
                    Summary.sourceText [] (exercise "e")
                        |> Expect.equal "Deleted piece, measures 1–4"
            ]
        , describe "calendar"
            [ test "has five weeks" <|
                \_ ->
                    Summary.calendar Time.utc now [] |> List.length |> Expect.equal 5
            , test "starts each week on a Monday" <|
                \_ ->
                    Summary.calendar Time.utc now []
                        |> List.filterMap (List.head >> Maybe.map .day)
                        |> Expect.equal [ ( 2026, 10, 5 ), ( 2026, 10, 12 ), ( 2026, 10, 19 ), ( 2026, 10, 26 ), ( 2026, 11, 2 ) ]
            , test "ends with the Sunday of the week that contains today" <|
                \_ ->
                    Summary.calendar Time.utc now []
                        |> List.concat
                        |> List.reverse
                        |> List.head
                        |> Maybe.map .day
                        |> Expect.equal (Just ( 2026, 11, 8 ))
            , test "counts the exercises of each day that count towards the daily goal" <|
                \_ ->
                    Summary.calendar Time.utc now [ attempt Daily 0 1, attempt Extra 0 1, attempt Daily 2 1 ]
                        |> doneCounts
                        |> Expect.equal [ ( ( 2026, 11, 6 ), 1 ), ( ( 2026, 11, 8 ), 2 ) ]
            , test "does not count repeats" <|
                \_ ->
                    Summary.calendar Time.utc now [ attempt Repeat 0 1 ]
                        |> doneCounts
                        |> Expect.equal []
            ]
        , describe "dayMark"
            [ test "marks a day that reached the daily goal as a completed set" <|
                \_ ->
                    Summary.dayMark today 3 { day = ( 2026, 11, 6 ), done = 3 }
                        |> Expect.equal Summary.SetCompleted
            , test "marks a day with fewer exercises than the daily goal as a started set" <|
                \_ ->
                    Summary.dayMark today 3 { day = ( 2026, 11, 6 ), done = 2 }
                        |> Expect.equal Summary.SetStarted
            , test "marks a day without exercises as having none" <|
                \_ ->
                    Summary.dayMark today 3 { day = ( 2026, 11, 6 ), done = 0 }
                        |> Expect.equal Summary.NoExercises
            , test "marks a day after today as upcoming" <|
                \_ ->
                    Summary.dayMark ( 2026, 11, 5 ) 3 { day = ( 2026, 11, 6 ), done = 0 }
                        |> Expect.equal Summary.Upcoming
            ]
        , describe "sourceParts"
            [ test "gives the piece's title and composer apart from the measures" <|
                \_ ->
                    Summary.sourceParts [ piece ] (exercise "e")
                        |> Expect.equal { title = "Sonatina", composer = "Clementi", measures = "measures 1–4" }
            , test "names a piece that is no longer in the library as deleted" <|
                \_ ->
                    Summary.sourceParts [] (exercise "e")
                        |> Expect.equal { title = "Deleted piece", composer = "", measures = "measures 1–4" }
            ]
        , describe "meanScores"
            [ test "averages each score over the attempts" <|
                \_ ->
                    Summary.meanScores [ attempt Daily 0 1, attempt Daily 0 0.5 ]
                        |> Expect.equal (Just { notes = 0.75, timing = Just 0.5, flow = 1 })
            , test "leaves attempts without a timing score out of the mean timing" <|
                \_ ->
                    Summary.meanScores [ attempt Daily 0 1, untimed (attempt Daily 0 0) ]
                        |> Maybe.andThen .timing
                        |> Expect.equal (Just 0.5)
            , test "gives no mean timing when no attempt has a timing score" <|
                \_ ->
                    Summary.meanScores [ untimed (attempt Daily 0 0) ]
                        |> Maybe.andThen .timing
                        |> Expect.equal Nothing
            , test "gives nothing for no attempts" <|
                \_ ->
                    Summary.meanScores [] |> Expect.equal Nothing
            ]
        , describe "recentEntries"
            [ test "lists the most recent attempt first" <|
                \_ ->
                    Summary.recentEntries [ exercise "e" ] [ attempt Daily 3 1, attempt Daily 1 1 ]
                        |> List.map (.attempt >> .id)
                        |> Expect.equal [ "1", "3" ]
            , test "leaves out attempts whose exercise is missing" <|
                \_ ->
                    Summary.recentEntries [ exercise "other" ] [ attempt Daily 0 1 ]
                        |> Expect.equal []
            , test "keeps at most twenty" <|
                \_ ->
                    Summary.recentEntries [ exercise "e" ] (List.map (\day -> attempt Daily day 1) (List.range 0 24))
                        |> List.length
                        |> Expect.equal 20
            ]
        , describe "adaptationText"
            [ test "names the source key of a transposition up a whole step to D major" <|
                \_ ->
                    Summary.adaptationText [ "key-d-major" ] (Transposed { semitones = 2, targetFifths = 2 })
                        |> Expect.equal "transposed from C major"
            , test "names the source key of a transposition down a fourth to F major" <|
                \_ ->
                    Summary.adaptationText [ "key-f-major" ] (Transposed { semitones = -5, targetFifths = -1 })
                        |> Expect.equal "transposed from B♭ major"
            , test "names a minor source key when the exercise is in a minor key" <|
                \_ ->
                    Summary.adaptationText [ "quarter-notes", "key-d-minor" ] (Transposed { semitones = 2, targetFifths = -1 })
                        |> Expect.equal "transposed from C minor"
            , test "names the major source key when the exercise has no key pattern" <|
                \_ ->
                    Summary.adaptationText [ "quarter-notes" ] (Transposed { semitones = 2, targetFifths = -1 })
                        |> Expect.equal "transposed from E♭ major"
            , test "describes one hand only" <|
                \_ ->
                    Summary.adaptationText [] (OneHand RightHand) |> Expect.equal "right hand only"
            , test "describes an octave shift down" <|
                \_ ->
                    Summary.adaptationText [] (OctaveShift LeftHand -1) |> Expect.equal "left hand moved down an octave"
            , test "describes a shift of two octaves up" <|
                \_ ->
                    Summary.adaptationText [] (OctaveShift RightHand 2) |> Expect.equal "right hand moved up 2 octaves"
            ]
        , describe "outcomesSentence"
            [ test "says when the pattern has not been met" <|
                \_ ->
                    Summary.outcomesSentence [] |> Expect.equal "You have not met this pattern in an exercise yet."
            , test "gives the average share of several exercises" <|
                \_ ->
                    Summary.outcomesSentence [ 1, 0.8 ]
                        |> Expect.equal "In your last 2 exercises with this pattern, you played 90% of its notes right on average."
            ]
        , describe "chipOf"
            [ test "shows a pattern still coming up that too few excerpts contain as not available yet" <|
                \_ ->
                    Summary.chipOf False ComingUp |> Expect.equal Summary.NotAvailableYet
            , test "shows a pattern still coming up that enough excerpts contain as coming up" <|
                \_ ->
                    Summary.chipOf True ComingUp |> Expect.equal (Summary.ShowsStanding ComingUp)
            , test "shows the standing of a pattern already met, however few excerpts contain it" <|
                \_ ->
                    Summary.chipOf False BeingWorkedOn |> Expect.equal (Summary.ShowsStanding BeingWorkedOn)
            ]
        ]
