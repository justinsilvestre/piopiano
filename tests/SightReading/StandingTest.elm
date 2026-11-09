module SightReading.StandingTest exposing (suite)

import Expect
import SightReading.Exercise exposing (Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import SightReading.Standing as Standing exposing (Standing(..))
import Test exposing (Test, describe, test)
import Time


exercise : Exercise
exercise =
    { id = "e", pieceId = "p", firstMeasure = 0, lastMeasure = 3, adaptations = [], level = 1, patternIds = [], tempoBpm = 80, musicXml = "", createdAt = Time.millisToPosix 0 }


{-| An attempt at minute `minute` in which ten notes of each given pattern were played and the given share of them was right.
-}
attempt : Kind -> Int -> List ( String, Float ) -> ExerciseAttempt
attempt kind minute shares =
    { id = String.fromInt minute
    , exerciseId = "e"
    , kind = kind
    , notes = 1
    , timing = Just 1
    , flow = 1
    , patternResults = List.map (\( patternId, share ) -> { patternId = patternId, correct = round (share * 10), total = 10 }) shares
    , tempoBpm = 80
    , startedAt = Time.millisToPosix (minute * 60000)
    , durationMs = 1000
    }


{-| Daily attempts on pattern "a" with the given shares, oldest first.
-}
history : List Float -> List ExerciseAttempt
history shares =
    List.indexedMap (\index share -> attempt Daily index [ ( "a", share ) ]) shares


scored : Float -> Float -> List ( String, Int, Int ) -> ExerciseAttempt
scored notes timing results =
    let
        base =
            attempt LevelCheck 0 []
    in
    { base | notes = notes, timing = Just timing, patternResults = List.map (\( patternId, correct, total ) -> { patternId = patternId, correct = correct, total = total }) results }


{-| A level check attempt with the given notes score and no timing score.
-}
untimed : Float -> ExerciseAttempt
untimed notes =
    let
        base =
            attempt LevelCheck 0 []
    in
    { base | notes = notes, timing = Nothing }


hours : Float -> Int
hours count =
    round (count * 60)


{-| A daily attempt at the given hour after the epoch, in minutes as `attempt` expects.
-}
dailyAt : Float -> ExerciseAttempt
dailyAt hour =
    attempt Daily (hours hour) []


atHour : Float -> Time.Posix
atHour hour =
    Time.millisToPosix (hours hour * 60000)


suite : Test
suite =
    describe "SightReading.Standing"
        [ describe "standing"
            [ test "is coming up for a pattern seen once" <|
                \_ -> Standing.standing "a" [ exercise ] (history [ 1 ]) |> Expect.equal ComingUp
            , test "is read well with three good shares out of five and a good latest one" <|
                \_ -> Standing.standing "a" [ exercise ] (history [ 0.5, 1, 0.5, 0.9, 1 ]) |> Expect.equal ReadWell
            , test "is being worked on when the latest share is poor" <|
                \_ -> Standing.standing "a" [ exercise ] (history [ 1, 1, 1, 1, 0.5 ]) |> Expect.equal BeingWorkedOn
            , test "is being worked on with only two good shares among the last five" <|
                \_ -> Standing.standing "a" [ exercise ] (history [ 1, 0.5, 0.5, 0.5, 1, 1 ]) |> Expect.equal BeingWorkedOn
            , test "ignores repeats and stretches" <|
                \_ ->
                    Standing.standing "a" [ exercise ] (attempt Repeat 0 [ ( "a", 1 ) ] :: attempt Stretch 1 [ ( "a", 1 ) ] :: history [ 1 ])
                        |> Expect.equal ComingUp
            , test "counts placement attempts" <|
                \_ ->
                    Standing.standing "a" [ exercise ] (attempt Placement 0 [ ( "a", 1 ) ] :: history [ 1 ])
                        |> Expect.equal BeingWorkedOn
            , test "ignores attempts in which the pattern has no notes" <|
                \_ ->
                    Standing.standing "a" [ exercise ] (scored 1 1 [ ( "a", 0, 0 ) ] :: history [ 1 ])
                        |> Expect.equal ComingUp
            ]
        , describe "standings"
            [ test "pairs each pattern with its standing" <|
                \_ ->
                    Standing.standings [ "a", "b" ] [ exercise ] (history [ 0.5, 0.5 ])
                        |> Expect.equal [ ( "a", BeingWorkedOn ), ( "b", ComingUp ) ]
            ]
        , describe "nextToIntroduce"
            [ test "is the first pattern coming up while fewer than two are being worked on" <|
                \_ ->
                    Standing.nextToIntroduce [ "a", "b", "c" ] [ exercise ] (history [ 0.5, 0.5 ])
                        |> Expect.equal (Just "b")
            , test "is nothing while two patterns are being worked on" <|
                \_ ->
                    Standing.nextToIntroduce [ "a", "b", "c" ] [ exercise ] [ attempt Daily 0 [ ( "a", 0.5 ), ( "b", 0.5 ) ], attempt Daily 1 [ ( "a", 0.5 ), ( "b", 0.5 ) ] ]
                        |> Expect.equal Nothing
            ]
        , describe "isLevelCheckUnlocked"
            [ test "is true when every pattern is read well" <|
                \_ -> Standing.isLevelCheckUnlocked [ "a" ] [ exercise ] (history [ 1, 1, 1 ]) |> Expect.equal True
            , test "is false when a pattern is not yet read well" <|
                \_ -> Standing.isLevelCheckUnlocked [ "a", "b" ] [ exercise ] (history [ 1, 1, 1 ]) |> Expect.equal False
            , test "is false for a level without patterns" <|
                \_ -> Standing.isLevelCheckUnlocked [] [ exercise ] [] |> Expect.equal False
            ]
        , describe "levelCheckVerdict"
            [ test "passes at 85 percent notes and timing on average" <|
                \_ -> (Standing.levelCheckVerdict [ scored 0.8 0.9 [], scored 0.9 0.8 [] ]).passed |> Expect.equal True
            , test "leaves attempts without a timing score out of the mean timing" <|
                \_ -> (Standing.levelCheckVerdict [ scored 0.9 0.9 [], untimed 0.85 ]).passed |> Expect.equal True
            , test "fails when no attempt has a timing score" <|
                \_ -> (Standing.levelCheckVerdict [ untimed 1 ]).passed |> Expect.equal False
            , test "fails when the mean timing is below 85 percent" <|
                \_ -> (Standing.levelCheckVerdict [ scored 1 0.8 [], scored 1 0.85 [] ]).passed |> Expect.equal False
            , test "lists the patterns whose summed share fell short, sorted" <|
                \_ ->
                    (Standing.levelCheckVerdict [ scored 1 1 [ ( "z", 8, 10 ), ( "a", 10, 10 ), ( "m", 1, 2 ) ], scored 1 1 [ ( "z", 8, 10 ), ( "a", 7, 10 ) ] ]).fellShort
                        |> Expect.equal [ "m", "z" ]
            ]
        , describe "countedAttempts"
            [ test "leaves out attempts whose exercise is unknown" <|
                \_ -> Standing.countedAttempts [] (history [ 1 ]) |> Expect.equal []
            ]
        , describe "streak"
            [ test "counts yesterday when today is not yet done" <|
                \_ -> Standing.streak Time.utc (atHour 60) 1 [ dailyAt 20, dailyAt 40 ] |> Expect.equal 2
            , test "includes today when today is done" <|
                \_ -> Standing.streak Time.utc (atHour 60) 1 [ dailyAt 40, dailyAt 50 ] |> Expect.equal 2
            , test "resets when yesterday was missed" <|
                \_ -> Standing.streak Time.utc (atHour 60) 1 [ dailyAt 20 ] |> Expect.equal 0
            , test "skips days on which the goal was not reached" <|
                \_ -> Standing.streak Time.utc (atHour 60) 2 [ dailyAt 20, dailyAt 21, dailyAt 40, dailyAt 50, dailyAt 51 ] |> Expect.equal 1
            , test "ignores repeats" <|
                \_ -> Standing.streak Time.utc (atHour 60) 1 [ attempt Repeat (hours 40) [] ] |> Expect.equal 0
            , test "ignores placement attempts" <|
                \_ -> Standing.streak Time.utc (atHour 60) 1 [ attempt Placement (hours 40) [] ] |> Expect.equal 0
            ]
        , describe "doneToday"
            [ test "uses the day boundary of the given zone" <|
                \_ ->
                    Standing.doneToday (Time.customZone 120 []) (atHour 36) [ dailyAt 23 ]
                        |> List.length
                        |> Expect.equal 1
            , test "leaves out attempts from the previous local day" <|
                \_ ->
                    Standing.doneToday (Time.customZone 120 []) (atHour 36) [ dailyAt 21 ]
                        |> List.length
                        |> Expect.equal 0
            , test "leaves out placement attempts" <|
                \_ ->
                    Standing.doneToday Time.utc (atHour 36) [ attempt Placement (hours 30) [] ]
                        |> List.length
                        |> Expect.equal 0
            , test "includes level-check attempts" <|
                \_ ->
                    Standing.doneToday Time.utc (atHour 36) [ attempt LevelCheck (hours 30) [] ]
                        |> List.length
                        |> Expect.equal 1
            ]
        , describe "recentOutcomes"
            [ test "gives the last attempts' shares, most recent first" <|
                \_ ->
                    Standing.recentOutcomes "a" 2 [ exercise ] (history [ 0.1, 0.2, 0.3 ])
                        |> List.map .share
                        |> Expect.equal [ 0.3, 0.2 ]
            ]
        ]
