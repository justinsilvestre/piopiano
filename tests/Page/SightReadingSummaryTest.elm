module Page.SightReadingSummaryTest exposing (suite)

import Expect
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


completedDays : List Summary.Day -> List Int
completedDays days =
    List.indexedMap Tuple.pair days
        |> List.filter (Tuple.second >> .isComplete)
        |> List.map Tuple.first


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
            [ test "has 28 days" <|
                \_ ->
                    Summary.calendar Time.utc now 1 [] |> List.length |> Expect.equal 28
            , test "ends with today" <|
                \_ ->
                    Summary.calendar Time.utc now 1 []
                        |> List.reverse
                        |> List.head
                        |> Maybe.map (.day >> Time.toDay Time.utc)
                        |> Expect.equal (Just 8)
            , test "marks the days on which the daily goal was reached, counting from the oldest" <|
                \_ ->
                    Summary.calendar Time.utc now 1 [ attempt Daily 0 1, attempt Daily 2 1 ]
                        |> completedDays
                        |> Expect.equal [ 25, 27 ]
            , test "leaves unmarked a day with fewer attempts than the daily goal" <|
                \_ ->
                    Summary.calendar Time.utc now 2 [ attempt Daily 0 1 ]
                        |> completedDays
                        |> Expect.equal []
            , test "does not count repeats" <|
                \_ ->
                    Summary.calendar Time.utc now 1 [ attempt Repeat 0 1 ]
                        |> completedDays
                        |> Expect.equal []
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
