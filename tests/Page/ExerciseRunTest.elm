module Page.ExerciseRunTest exposing (suite)

import Dict
import Expect
import Fixtures exposing (note, step)
import Midi
import Page.ExerciseRun as ExerciseRun exposing (Phase(..), Run)
import PartFixtures
import Practice.Engine exposing (Timing(..))
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import Session exposing (Session)
import Set
import Settings
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.ExerciseAttempt as ExerciseAttempt
import SightReading.Pattern as Pattern
import SightReading.Select exposing (Role(..), Slot)
import Test exposing (Test, describe, test)
import Time


{-| Quarter notes at 120 beats per minute in 4/4 in the right hand, as the extraction labels the single staff of a one-hand excerpt.
The count-in lasts two seconds, and the steps are due 2, 2.5, and 3 seconds after the playback origin.
-}
excerptSteps : List Step
excerptSteps =
    [ step 0 0 [ note RightHand 48 ], step 1 0.25 [ note RightHand 50 ], step 2 0.5 [ note RightHand 52 ] ]


now : Time.Posix
now =
    Time.millisToPosix 1000000


session : Session
session =
    { data = { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = Nothing, settings = Settings.default }
    , midi = Midi.unavailable
    , now = now
    , zone = Time.utc
    , heldKeys = []
    , assistantPassword = Nothing
    , assistant = Dict.empty
    , deviceAnalyses = Dict.empty
    , builtIns = []
    , collections = []
    , shippedAnalysed = Set.empty
    , builtInGrades = Dict.empty
    , deviceGrades = Dict.empty
    , builtInIndex = Session.NotRead
    }


slot : Role -> List Adaptation -> Slot
slot role adaptations =
    { role = role
    , source =
        { pieceId = "piece"
        , composer = "composer"
        , isBuiltIn = False
        }
    , firstMeasure = 0
    , lastMeasure = 3
    , adaptations = adaptations
    , level = 1
    , tempoBpm = 120
    , patternIds = [ "not-in-the-excerpt" ]
    }


slotWithPatterns : List String -> Slot
slotWithPatterns patternIds =
    slot WarmUp [] |> (\plain -> { plain | patternIds = patternIds })


{-| A run for the given slot whose excerpt has been built and shown.
-}
shown : Role -> List Adaptation -> Run
shown role adaptations =
    ExerciseRun.fresh now ExerciseAttempt.Daily "exercise" (slot role adaptations)
        |> ExerciseRun.built "<score-partwise/>"
        |> ExerciseRun.loaded session excerptSteps


{-| The wall-clock time of the playback origin, in milliseconds.
-}
originMs : Int
originMs =
    10000


{-| A key struck the given number of seconds after the playback origin.
-}
at : Float -> Int -> Run -> Run
at seconds =
    ExerciseRun.strike (Timed (Time.millisToPosix (originMs + round (seconds * 1000))))


{-| The excerpt of a left-hand-only exercise, played with each note struck when due.
-}
playedLeftHandOnly : Run
playedLeftHandOnly =
    ExerciseRun.begin session (shown WarmUp [ OneHand LeftHand ])
        |> Tuple.first
        |> ExerciseRun.withOrigin (toFloat originMs)
        |> ExerciseRun.reach 0
        |> at 2 48
        |> ExerciseRun.reach 1
        |> at 2.5 50
        |> ExerciseRun.reach 2
        |> at 3 52


{-| The summary of a run once finished, or `Nothing` when it was not playing.
-}
finishedSummary : Run -> Maybe { notes : Float, correctMidis : List Int }
finishedSummary run =
    case ExerciseRun.finish now run |> Maybe.map (Tuple.first >> .phase) of
        Just (Finished done) ->
            Just { notes = done.summary.notes, correctMidis = done.summary.perNote |> List.filter .correct |> List.map .midi }

        _ ->
            Nothing


isLooking : Phase -> Bool
isLooking phase =
    case phase of
        Looking _ _ ->
            True

        _ ->
            False


suite : Test
suite =
    describe "Page.ExerciseRun"
        [ describe "loaded"
            [ test "goes on to the look phase once the excerpt is shown" <|
                \_ -> (shown WarmUp []).phase |> isLooking |> Expect.equal True
            , test "first introduces the pattern of a stretch that is still coming up" <|
                \_ -> (shown (Stretch "time-3-4") []).phase |> Expect.equal (Introducing "time-3-4")
            , test "works out the patterns from the excerpt's steps" <|
                \_ -> (shown WarmUp []).exercise.patternIds |> Expect.equal (Pattern.present excerptSteps)
            , test "keeps the key pattern the index gave the excerpt, whatever key its notes alone suggest" <|
                \_ ->
                    ExerciseRun.fresh now ExerciseAttempt.Daily "exercise" (slotWithPatterns [ "key-c-major" ])
                        |> ExerciseRun.built "<score-partwise/>"
                        |> ExerciseRun.loaded session PartFixtures.inGMinor
                        |> .exercise
                        |> .patternIds
                        |> List.filter (String.startsWith "key-")
                        |> Expect.equal [ "key-c-major" ]
            ]
        , describe "begin"
            [ describe "for a left-hand-only excerpt played on time"
                [ test "reports all notes correct" <|
                    \_ -> finishedSummary playedLeftHandOnly |> Maybe.map .notes |> Expect.equal (Just 1)
                , test "scores every note of the excerpt" <|
                    \_ -> finishedSummary playedLeftHandOnly |> Maybe.map .correctMidis |> Expect.equal (Just [ 48, 50, 52 ])
                ]
            ]
        , describe "strike"
            [ test "remembers the note struck while looking the excerpt over" <|
                \_ -> shown WarmUp [] |> at 0 60 |> ExerciseRun.heardWhileLooking |> Expect.equal (Just 60)
            , test "remembers only the last note struck while looking the excerpt over" <|
                \_ -> shown WarmUp [] |> at 0 60 |> at 1 62 |> ExerciseRun.heardWhileLooking |> Expect.equal (Just 62)
            , test "leaves the look phase's countdown alone" <|
                \_ -> (shown WarmUp [] |> at 0 60).phase |> isLooking |> Expect.equal True
            , test "remembers nothing once playing" <|
                \_ -> ExerciseRun.begin session (shown WarmUp []) |> Tuple.first |> at 0 60 |> ExerciseRun.heardWhileLooking |> Expect.equal Nothing
            ]
        , describe "again"
            [ test "forgets the note heard while looking the excerpt over" <|
                \_ ->
                    let
                        run =
                            shown WarmUp [] |> at 0 60
                    in
                    ExerciseRun.again now run.exercise run |> ExerciseRun.heardWhileLooking |> Expect.equal Nothing
            , test "keeps the steps of the shown excerpt" <|
                \_ ->
                    let
                        run =
                            shown WarmUp []
                    in
                    (ExerciseRun.again now run.exercise run).steps |> Expect.equal excerptSteps
            , test "records the attempt as a repeat" <|
                \_ ->
                    let
                        run =
                            shown WarmUp []
                    in
                    (ExerciseRun.again now run.exercise run).kind |> Expect.equal ExerciseAttempt.Repeat
            ]
        ]
