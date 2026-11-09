module SightReading.OutcomeTest exposing (suite)

import Expect
import Fixtures exposing (note, step, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import SightReading
import SightReading.ExerciseAttempt as Attempt exposing (ExerciseAttempt)
import SightReading.Outcome as Outcome
import SightReading.Request as Request
import SightReading.Select as Select
import Test exposing (Test, describe, test)
import Time


{-| Two half notes and two quarter notes in the right hand.
-}
steps : List Step
steps =
    [ step 10 0 [ valued Half 0 RightHand 60 ]
    , step 11 0.5 [ valued Half 0 RightHand 62 ]
    , step 12 1 [ note RightHand 64 ]
    , step 13 1.25 [ note RightHand 65 ]
    ]


{-| Per-note results by position among the steps: the first half note right, the second wrong, both quarter notes right.
-}
perNote : List { stepIndex : Int, midi : Int, hand : Hand, correct : Bool, inTime : Bool }
perNote =
    [ { stepIndex = 0, midi = 60, hand = RightHand, correct = True, inTime = True }
    , { stepIndex = 1, midi = 62, hand = RightHand, correct = False, inTime = False }
    , { stepIndex = 2, midi = 64, hand = RightHand, correct = True, inTime = True }
    , { stepIndex = 3, midi = 65, hand = RightHand, correct = True, inTime = True }
    ]


checkAttempt : Float -> ExerciseAttempt
checkAttempt score =
    { id = "a", exerciseId = "e", kind = Attempt.LevelCheck, notes = score, timing = Just score, flow = 1, patternResults = [], tempoBpm = 60, startedAt = Time.millisToPosix 0, durationMs = 1000 }


suite : Test
suite =
    describe "SightReading.Outcome"
        [ describe "patternResults"
            [ test "counts the right notes of a pattern among the notes it covers" <|
                \_ ->
                    Outcome.patternResults steps [ "half-notes" ] perNote
                        |> Expect.equal [ { patternId = "half-notes", correct = 1, total = 2 } ]
            , test "matches results to steps by position when step indexes do not start at 0" <|
                \_ ->
                    Outcome.patternResults steps [ "quarter-notes" ] perNote
                        |> Expect.equal [ { patternId = "quarter-notes", correct = 2, total = 2 } ]
            , test "leaves out patterns that cover no scored note" <|
                \_ ->
                    Outcome.patternResults steps [ "eighth-notes" ] perNote
                        |> Expect.equal []
            ]
        , describe "attemptKind"
            [ test "records a daily set's focus exercise as daily" <|
                \_ -> Outcome.attemptKind Request.DailySet (Select.Focus "half-notes") |> Expect.equal Attempt.Daily
            , test "records a daily set's stretch exercise as a stretch" <|
                \_ -> Outcome.attemptKind Request.DailySet (Select.Stretch "ties") |> Expect.equal Attempt.Stretch
            , test "records an extra exercise as extra" <|
                \_ -> Outcome.attemptKind Request.ExtraExercise Select.Mixed |> Expect.equal Attempt.Extra
            , test "records practice of one pattern as extra" <|
                \_ -> Outcome.attemptKind (Request.PatternPractice "ties") Select.Mixed |> Expect.equal Attempt.Extra
            , test "records a level check exercise as a level check" <|
                \_ -> Outcome.attemptKind Request.LevelCheck Select.Check |> Expect.equal Attempt.LevelCheck
            , test "records a placement exercise as a placement" <|
                \_ -> Outcome.attemptKind Request.Placement Select.Check |> Expect.equal Attempt.Placement
            ]
        , describe "afterPlacement"
            [ test "sets the level" <|
                \_ -> Outcome.afterPlacement (Time.millisToPosix 5) 4 SightReading.default |> .level |> Expect.equal 4
            , test "records when the level was set" <|
                \_ -> Outcome.afterPlacement (Time.millisToPosix 5) 4 SightReading.default |> .levelSetAt |> Expect.equal (Time.millisToPosix 5)
            ]
        , describe "afterLevelCheck"
            [ describe "when the check passes"
                [ test "raises the level by one" <|
                    \_ ->
                        Outcome.afterLevelCheck (Time.millisToPosix 5) SightReading.default (List.repeat 3 (checkAttempt 0.9))
                            |> .raised
                            |> Maybe.map .level
                            |> Expect.equal (Just 2)
                , test "records when the level was set" <|
                    \_ ->
                        Outcome.afterLevelCheck (Time.millisToPosix 5) SightReading.default (List.repeat 3 (checkAttempt 0.9))
                            |> .raised
                            |> Maybe.map .levelSetAt
                            |> Expect.equal (Just (Time.millisToPosix 5))
                , test "never raises the level above the last" <|
                    \_ ->
                        Outcome.afterLevelCheck (Time.millisToPosix 5) { level = 8, levelSetAt = Time.millisToPosix 0, dailyGoal = 5, tempoPreference = SightReading.Relaxed, sources = SightReading.OwnPieces, playOtherHand = True } (List.repeat 3 (checkAttempt 0.9))
                            |> .raised
                            |> Maybe.map .level
                            |> Expect.equal (Just 8)
                ]
            , test "when the check fails, keeps the level" <|
                \_ ->
                    Outcome.afterLevelCheck (Time.millisToPosix 5) SightReading.default (List.repeat 3 (checkAttempt 0.5))
                        |> .raised
                        |> Expect.equal Nothing
            ]
        ]
