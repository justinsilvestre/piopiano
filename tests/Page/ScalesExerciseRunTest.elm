module Page.ScalesExerciseRunTest exposing (suite)

import Expect
import Page.ScalesExerciseFixtures exposing (cMajor, now, sessionWith, steps)
import Page.ScalesExerciseRun as ScalesExerciseRun exposing (Phase(..), Run)
import Scales.Attempt exposing (Kind(..))
import Scales.Request as Request
import Test exposing (Test, describe, test)


rendering : Run
rendering =
    ScalesExerciseRun.fresh 0 Daily cMajor


ready : Run
ready =
    ScalesExerciseRun.loaded steps rendering


playing : Run
playing =
    ScalesExerciseRun.begin (sessionWith Nothing) ready |> Tuple.first


finished : Run
finished =
    ScalesExerciseRun.finish now playing |> Maybe.map Tuple.first |> Maybe.withDefault playing


{-| The name of a phase, since the phases that hold a run cannot be compared.
-}
phaseName : Run -> String
phaseName run =
    case run.phase of
        Rendering ->
            "Rendering"

        Ready ->
            "Ready"

        Playing _ ->
            "Playing"

        Finished _ ->
            "Finished"


attemptKindOf : Run -> Maybe Kind
attemptKindOf run =
    ScalesExerciseRun.finish now run |> Maybe.map (\( _, build ) -> (build "attempt").kind)


suite : Test
suite =
    describe "Page.ScalesExerciseRun"
        [ describe "phases"
            [ test "a fresh run waits for its score to render" <|
                \_ -> phaseName rendering |> Expect.equal "Rendering"
            , test "a rendered run is ready" <|
                \_ -> phaseName ready |> Expect.equal "Ready"
            , test "a ready run starts playing" <|
                \_ -> phaseName playing |> Expect.equal "Playing"
            , test "a run still rendering does not start" <|
                \_ -> ScalesExerciseRun.begin (sessionWith Nothing) rendering |> Tuple.first |> phaseName |> Expect.equal "Rendering"
            , test "a played run finishes" <|
                \_ -> phaseName finished |> Expect.equal "Finished"
            , test "a run that is not playing cannot finish" <|
                \_ -> ScalesExerciseRun.finish now ready |> Maybe.map (always ()) |> Expect.equal Nothing
            , test "a stopped run is ready again" <|
                \_ -> ScalesExerciseRun.stop playing |> phaseName |> Expect.equal "Ready"
            , test "a finished run played again is ready" <|
                \_ -> ScalesExerciseRun.again finished |> phaseName |> Expect.equal "Ready"
            , test "a run played again keeps the score's steps" <|
                \_ -> (ScalesExerciseRun.again finished).steps |> Expect.equal steps
            ]
        , describe "attemptKind"
            [ test "is daily in the daily set" <|
                \_ -> ScalesExerciseRun.attemptKind Request.DailySet |> Expect.equal Daily
            , test "is a level check in a level check" <|
                \_ -> ScalesExerciseRun.attemptKind Request.LevelCheck |> Expect.equal LevelCheck
            , test "is again for one item played on its own" <|
                \_ -> ScalesExerciseRun.attemptKind (Request.PlayItem "item") |> Expect.equal Again
            , test "is practice in a practice sitting" <|
                \_ -> ScalesExerciseRun.attemptKind (Request.Practice "item") |> Expect.equal Practice
            ]
        , describe "finish"
            [ test "records the run's kind" <|
                \_ -> attemptKindOf playing |> Expect.equal (Just Daily)
            , test "records a replay after the score was shown as played again" <|
                \_ ->
                    ScalesExerciseRun.again finished
                        |> ScalesExerciseRun.begin (sessionWith Nothing)
                        |> Tuple.first
                        |> attemptKindOf
                        |> Expect.equal (Just Again)
            , test "records the level the run was played at" <|
                \_ -> ScalesExerciseRun.finish now playing |> Maybe.map (\( _, build ) -> (build "attempt").level) |> Expect.equal (Just 0)
            ]
        ]
