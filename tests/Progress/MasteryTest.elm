module Progress.MasteryTest exposing (suite)

import Expect
import Progress.Attempt exposing (Attempt, Mode(..))
import Progress.Mastery as Mastery exposing (Level(..))
import Score.Hand exposing (Hands(..))
import Test exposing (Test, describe, test)
import Time


attempt : Hands -> Float -> Int -> Attempt
attempt hands accuracy startedAt =
    { id = String.fromInt startedAt, pieceId = "p", sectionId = "s", mode = PracticeMode, hands = hands, tempoPercent = 100, accuracy = accuracy, timing = Nothing, wrongNotes = 0, stepsPlayed = 10, startedAt = Time.millisToPosix startedAt, durationMs = 1000 }


suite : Test
suite =
    describe "Progress.Mastery"
        [ describe "level"
            [ test "is not practiced without attempts" <|
                \_ -> Mastery.level [] |> Expect.equal NotPracticed
            , test "ignores one-handed attempts" <|
                \_ -> Mastery.level [ attempt RightOnly 1 3 ] |> Expect.equal NotPracticed
            , test "is mastered from 95 percent with both hands" <|
                \_ -> Mastery.level [ attempt Both 0.95 3 ] |> Expect.equal Mastered
            , test "is competent from 80 percent" <|
                \_ -> Mastery.level [ attempt Both 0.8 3 ] |> Expect.equal Competent
            , test "is learning below 80 percent" <|
                \_ -> Mastery.level [ attempt Both 0.5 3 ] |> Expect.equal Learning
            , test "looks only at the three most recent attempts" <|
                \_ ->
                    Mastery.level [ attempt Both 0.5 4, attempt Both 0.5 3, attempt Both 0.5 2, attempt Both 1 1 ]
                        |> Expect.equal Learning
            ]
        , describe "forHands"
            [ test "is nothing when that hand choice has no attempts" <|
                \_ -> Mastery.forHands LeftOnly [ attempt Both 1 1 ] |> Expect.equal Nothing
            , test "reports the best accuracy and latest date" <|
                \_ ->
                    Mastery.forHands Both [ attempt Both 0.7 5, attempt Both 0.9 2 ]
                        |> Expect.equal (Just { best = 0.9, lastAt = Time.millisToPosix 5, count = 2 })
            ]
        ]
