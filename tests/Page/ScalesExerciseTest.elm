module Page.ScalesExerciseTest exposing (suite)

import Expect
import Page.ScalesExercise as ScalesExercise exposing (Effect(..), Model, Msg(..))
import Page.ScalesExerciseFixtures exposing (cMajor, gMajor, now, sessionWith, steps)
import Page.ScalesExerciseRun
import Random
import Scales exposing (Scales)
import Scales.Attempt as Attempt
import Scales.AttemptFixtures exposing (attempt)
import Scales.Item as Item
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Session exposing (Session)
import Test exposing (Test, describe, test)
import Time


scales : Int -> Scales
scales level =
    { level = level, levelSetAt = Time.millisToPosix 0, dailyGoal = 3 }


session : Session
session =
    sessionWith (Just (scales 2))


{-| Renders the current item's score, starts it, and lets its playback end, giving the effects of the end.
-}
playedWithEffects : Model -> ( Model, List Effect )
playedWithEffects model =
    let
        ( rendered, _, _ ) =
            ScalesExercise.update session (ScoreLoaded steps) model

        ( started, _, _ ) =
            ScalesExercise.update session StartPressed rendered

        ( ended, _, effects ) =
            ScalesExercise.onPlaybackEnded session started
    in
    ( ended, effects )


played : Model -> Model
played =
    playedWithEffects >> Tuple.first


next : Model -> ( Model, List Effect )
next model =
    ScalesExercise.update session NextPressed model |> (\( moved, _, effects ) -> ( moved, effects ))


effectNames : List Effect -> List String
effectNames =
    List.map
        (\effect ->
            case effect of
                RecordScaleAttempt _ ->
                    "RecordScaleAttempt"

                SaveScales _ ->
                    "SaveScales"

                OpenItem _ ->
                    "OpenItem"

                Finished ->
                    "Finished"
        )


isFinished : Model -> Bool
isFinished model =
    case Maybe.map .phase model.run of
        Just (Page.ScalesExerciseRun.Finished _) ->
            True

        _ ->
            False


{-| A practice sitting of C major for a session with the given attempts.
-}
sittingAfter : List Attempt.Attempt -> Model
sittingAfter attempts =
    let
        ( model, _, _ ) =
            ScalesExercise.init (sessionWithAttempts attempts) (Random.initialSeed 0) (Practice (Item.id cMajor))
    in
    model


sessionWithAttempts : List Attempt.Attempt -> Session
sessionWithAttempts attempts =
    let
        data =
            session.data
    in
    { session | data = { data | scaleAttempts = attempts } }


{-| Three good daily attempts of C major on three days before `now`.
-}
playedWell : List Attempt.Attempt
playedWell =
    List.map (\day -> attempt Attempt.Daily cMajor (Time.posixToMillis now - day * 24 * 60 * 60 * 1000) 0.95) [ 3, 2, 1 ]


press : Msg -> Model -> Model
press msg model =
    ScalesExercise.update session msg model |> (\( pressed, _, _ ) -> pressed)


suite : Test
suite =
    describe "Page.ScalesExercise"
        [ describe "forItems"
            [ test "starts with the first item" <|
                \_ -> ScalesExercise.forItems DailySet 2 [ cMajor, gMajor ] |> .run |> Maybe.map .item |> Expect.equal (Just cMajor)
            , test "has no run when there is nothing to play" <|
                \_ -> ScalesExercise.forItems DailySet 2 [] |> .run |> Expect.equal Nothing
            , test "plays the daily set's items as daily attempts" <|
                \_ -> ScalesExercise.forItems DailySet 2 [ cMajor ] |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.Daily)
            , test "plays a level check's items as level check attempts" <|
                \_ -> ScalesExercise.forItems LevelCheck 2 [ cMajor ] |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.LevelCheck)
            , test "plays one item on its own as played again" <|
                \_ -> ScalesExercise.forItems (PlayItem "item") 2 [ cMajor ] |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.Again)
            ]
        , describe "onPlaybackEnded"
            [ test "records one attempt" <|
                \_ -> ScalesExercise.forItems DailySet 2 [ cMajor ] |> playedWithEffects |> Tuple.second |> effectNames |> Expect.equal [ "RecordScaleAttempt" ]
            , test "shows the result" <|
                \_ -> ScalesExercise.forItems DailySet 2 [ cMajor ] |> played |> isFinished |> Expect.equal True
            ]
        , describe "update"
            [ describe "when Next is pressed in a set"
                [ test "goes on to the next item" <|
                    \_ -> ScalesExercise.forItems DailySet 2 [ cMajor, gMajor ] |> played |> next |> Tuple.first |> .run |> Maybe.map .item |> Expect.equal (Just gMajor)
                , test "counts the next item's position" <|
                    \_ -> ScalesExercise.forItems DailySet 2 [ cMajor, gMajor ] |> played |> next |> Tuple.first |> .position |> Expect.equal 2
                , test "leaves the screen after the last item" <|
                    \_ -> ScalesExercise.forItems DailySet 2 [ cMajor ] |> played |> next |> Tuple.second |> effectNames |> Expect.equal [ "Finished" ]
                ]
            , describe "when Again is pressed"
                [ test "plays the item again as played again" <|
                    \_ ->
                        ScalesExercise.forItems DailySet 2 [ cMajor ]
                            |> played
                            |> ScalesExercise.update session AgainPressed
                            |> (\( model, _, _ ) -> model.run |> Maybe.map .kind)
                            |> Expect.equal (Just Attempt.Again)
                , test "does nothing in a level check" <|
                    \_ ->
                        ScalesExercise.forItems LevelCheck 2 [ cMajor ]
                            |> played
                            |> ScalesExercise.update session AgainPressed
                            |> (\( model, _, _ ) -> isFinished model)
                            |> Expect.equal True
                ]
            , describe "when Next is pressed after a level check's last item"
                [ test "gives the verdict" <|
                    \_ -> ScalesExercise.forItems LevelCheck 2 [ cMajor ] |> played |> next |> Tuple.first |> .verdict |> Expect.notEqual Nothing
                , test "keeps the attempt of every item for the verdict" <|
                    \_ -> ScalesExercise.forItems LevelCheck 2 [ cMajor, gMajor ] |> played |> next |> Tuple.first |> played |> .checkAttempts |> List.length |> Expect.equal 2
                ]
            , test "asks to open the item with its score" <|
                \_ ->
                    ScalesExercise.forItems DailySet 2 [ cMajor ]
                        |> ScalesExercise.update session (OpenItemPressed "item")
                        |> (\( _, _, effects ) -> effectNames effects)
                        |> Expect.equal [ "OpenItem" ]
            ]
        , describe "a practice sitting"
            [ test "has three runs for an item not yet played well" <|
                \_ -> sittingAfter [] |> .total |> Expect.equal 3
            , test "has one run for an item played well" <|
                \_ -> sittingAfter playedWell |> .total |> Expect.equal 1
            , test "plays the item" <|
                \_ -> sittingAfter [] |> .run |> Maybe.map .item |> Expect.equal (Just cMajor)
            , test "records practice attempts" <|
                \_ -> sittingAfter [] |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.Practice)
            , describe "when the next run is started"
                [ test "plays the item again" <|
                    \_ -> sittingAfter [] |> played |> next |> Tuple.first |> .run |> Maybe.map .item |> Expect.equal (Just cMajor)
                , test "counts the run's position" <|
                    \_ -> sittingAfter [] |> played |> next |> Tuple.first |> .position |> Expect.equal 2
                , test "records it as a practice attempt" <|
                    \_ -> sittingAfter [] |> played |> next |> Tuple.first |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.Practice)
                ]
            , describe "when Once more is pressed after the last run"
                [ test "adds a run" <|
                    \_ -> sittingAfter playedWell |> played |> press OnceMorePressed |> .total |> Expect.equal 2
                , test "starts the added run" <|
                    \_ -> sittingAfter playedWell |> played |> press OnceMorePressed |> .position |> Expect.equal 2
                , test "records it as a practice attempt" <|
                    \_ -> sittingAfter playedWell |> played |> press OnceMorePressed |> .run |> Maybe.map .kind |> Expect.equal (Just Attempt.Practice)
                ]
            , test "ignores Once more before the last run" <|
                \_ -> sittingAfter [] |> played |> press OnceMorePressed |> .total |> Expect.equal 3
            ]
        , describe "raisedAfterCheck"
            [ test "raises the level by one when the check passed" <|
                \_ -> ScalesExercise.raisedAfterCheck now (scales 2) { passed = True, fellShort = [] } |> Maybe.map .level |> Expect.equal (Just 3)
            , test "records when the level was raised" <|
                \_ -> ScalesExercise.raisedAfterCheck now (scales 2) { passed = True, fellShort = [] } |> Maybe.map .levelSetAt |> Expect.equal (Just now)
            , test "keeps the level when the check failed" <|
                \_ -> ScalesExercise.raisedAfterCheck now (scales 2) { passed = False, fellShort = [ "item" ] } |> Expect.equal Nothing
            , test "never raises the level above the highest" <|
                \_ -> ScalesExercise.raisedAfterCheck now (scales Level.highest) { passed = True, fellShort = [] } |> Expect.equal Nothing
            ]
        ]
