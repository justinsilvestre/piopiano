module Scales.StandingTest exposing (suite)

import Expect
import Random
import Scales.Attempt as Attempt exposing (Attempt)
import Scales.AttemptFixtures exposing (attempt, scaleC, scaleD, scaleE)
import Scales.Check as Check
import Scales.Item as Item exposing (Item)
import Scales.Requirements as Requirements
import Scales.Standing as Standing exposing (Standing(..))
import Test exposing (Test, describe, test)
import Time


itemId : String
itemId =
    Item.id scaleC


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


hourMillis : Int
hourMillis =
    60 * 60 * 1000


{-| Attempts of the given kind at the C scale with the given notes scores, one a day at noon, oldest first.
-}
history : Attempt.Kind -> List Float -> List Attempt
history kind scores =
    List.indexedMap (\index notes -> attempt kind scaleC (onDay (index + 1)) notes) scores


onDay : Int -> Int
onDay day =
    day * dayMillis + 12 * hourMillis


standingAfter : List Float -> Standing
standingAfter scores =
    Standing.standing Time.utc itemId (history Attempt.Daily scores)


{-| A poor run followed by a good one at the C scale, on each of the given days.
-}
poorThenGoodOn : List Int -> List Attempt
poorThenGoodOn days =
    List.concatMap (\day -> [ attempt Attempt.Daily scaleC (onDay day) 0.5, attempt Attempt.Daily scaleC (onDay day + hourMillis) 0.95 ]) days


suite : Test
suite =
    describe "Scales.Standing"
        [ describe "standing"
            [ test "is coming up before any attempt" <|
                \_ -> standingAfter [] |> Expect.equal ComingUp
            , test "is being worked on after one poor attempt" <|
                \_ -> standingAfter [ 0.5 ] |> Expect.equal BeingWorkedOn
            , test "is being worked on after one good attempt" <|
                \_ -> standingAfter [ 0.95 ] |> Expect.equal BeingWorkedOn
            , test "is played well after three good attempts" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.95 ] |> Expect.equal PlayedWell
            , test "counts exactly 90% as good" <|
                \_ -> standingAfter [ 0.9, 0.9, 0.9 ] |> Expect.equal PlayedWell
            , test "is being worked on with only two good attempts" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.5 ] |> Expect.equal BeingWorkedOn
            , test "is played well with three good attempts of the last five when the latest is good" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.5, 0.5, 0.95 ] |> Expect.equal PlayedWell
            , test "is being worked on when the latest attempt is poor, though three of five were good" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.5, 0.95, 0.5 ] |> Expect.equal BeingWorkedOn
            , test "goes back to being worked on when played poorly after being played well" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.95, 0.5 ] |> Expect.equal BeingWorkedOn
            , test "is played well again after good attempts follow a poor one" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.95, 0.5, 0.95 ] |> Expect.equal PlayedWell
            , test "forgets attempts older than the last five" <|
                \_ -> standingAfter [ 0.95, 0.95, 0.5, 0.5, 0.5, 0.95 ] |> Expect.equal BeingWorkedOn
            , test "counts level-check attempts" <|
                \_ -> Standing.standing Time.utc itemId (history Attempt.LevelCheck [ 0.95, 0.95, 0.95 ]) |> Expect.equal PlayedWell
            , test "ignores attempts played again after the score was shown" <|
                \_ -> Standing.standing Time.utc itemId (history Attempt.Again [ 0.95, 0.95, 0.95 ]) |> Expect.equal ComingUp
            , test "is not changed by a poor attempt played again" <|
                \_ ->
                    Standing.standing Time.utc itemId (history Attempt.Daily [ 0.95, 0.95, 0.95 ] ++ [ attempt Attempt.Again scaleC (onDay 9) 0.1 ])
                        |> Expect.equal PlayedWell
            , test "counts attempts from practice sittings" <|
                \_ -> Standing.standing Time.utc itemId (history Attempt.Practice [ 0.95, 0.95, 0.95 ]) |> Expect.equal PlayedWell
            , test "ignores runs from the score" <|
                \_ -> Standing.standing Time.utc itemId (history Attempt.FromScore [ 0.95, 0.95, 0.95 ]) |> Expect.equal ComingUp
            , test "ignores attempts of other items" <|
                \_ -> Standing.standing Time.utc (Item.id scaleD) (history Attempt.Daily [ 0.95, 0.95, 0.95 ]) |> Expect.equal ComingUp
            , test "does not depend on the order the attempts are listed in" <|
                \_ -> Standing.standing Time.utc itemId (List.reverse (history Attempt.Daily [ 0.95, 0.95, 0.95, 0.5 ])) |> Expect.equal BeingWorkedOn
            , describe "when an item is played several times a day"
                [ test "is being worked on after three good attempts on one day" <|
                    \_ ->
                        Standing.standing Time.utc itemId (List.map (\hour -> attempt Attempt.Daily scaleC (onDay 1 + hour * hourMillis) 0.95) [ 0, 1, 2 ])
                            |> Expect.equal BeingWorkedOn
                , test "counts the best attempt of each day" <|
                    \_ -> Standing.standing Time.utc itemId (poorThenGoodOn [ 1, 2, 3 ]) |> Expect.equal PlayedWell
                , test "counts the best attempt of the latest day, though a poorer one came after it" <|
                    \_ ->
                        Standing.standing Time.utc itemId (poorThenGoodOn [ 1, 2, 3 ] ++ [ attempt Attempt.Daily scaleC (onDay 3 + 2 * hourMillis) 0.5 ])
                            |> Expect.equal PlayedWell
                , test "groups attempts by the local calendar day" <|
                    \_ ->
                        Standing.standing (Time.customZone 120 [])
                            itemId
                            [ attempt Attempt.Daily scaleC (2 * dayMillis - hourMillis) 0.95
                            , attempt Attempt.Daily scaleC (2 * dayMillis + hourMillis) 0.95
                            , attempt Attempt.Daily scaleC (onDay 3) 0.95
                            ]
                            |> Expect.equal BeingWorkedOn
                ]
            ]
        , describe "nextToIntroduce"
            [ test "is the first coming-up item when none is being worked on" <|
                \_ -> Standing.nextToIntroduce Time.utc [ scaleC, scaleD ] [] |> Expect.equal (Just scaleC)
            , test "skips items already played" <|
                \_ -> Standing.nextToIntroduce Time.utc [ scaleC, scaleD ] (history Attempt.Daily [ 0.5 ]) |> Expect.equal (Just scaleD)
            , test "is still given when one item is being worked on" <|
                \_ -> Standing.nextToIntroduce Time.utc [ scaleC, scaleD, scaleE ] (history Attempt.Daily [ 0.5 ]) |> Expect.equal (Just scaleD)
            , test "is nothing when two items are being worked on" <|
                \_ ->
                    Standing.nextToIntroduce Time.utc [ scaleC, scaleD, scaleE ] (history Attempt.Daily [ 0.5 ] ++ [ attempt Attempt.Daily scaleD (onDay 5) 0.5 ])
                        |> Expect.equal Nothing
            , test "is nothing when no item is coming up" <|
                \_ -> Standing.nextToIntroduce Time.utc [ scaleC ] (history Attempt.Daily [ 0.5 ]) |> Expect.equal Nothing
            ]
        , describe "isCheckUnlocked"
            [ test "is true when every item is played well" <|
                \_ -> Standing.isCheckUnlocked Time.utc [ scaleC ] (history Attempt.Daily [ 0.95, 0.95, 0.95 ]) |> Expect.equal True
            , test "is false when one item is not yet played well" <|
                \_ -> Standing.isCheckUnlocked Time.utc [ scaleC, scaleD ] (history Attempt.Daily [ 0.95, 0.95, 0.95 ]) |> Expect.equal False
            , test "is false when the level has no items" <|
                \_ -> Standing.isCheckUnlocked Time.utc [] [] |> Expect.equal False
            ]
        , describe "checkVerdict"
            [ test "passes at 85% notes and 85% timing on average" <|
                \_ -> Standing.checkVerdict [ attempt Attempt.LevelCheck scaleC 1 0.85, attempt Attempt.LevelCheck scaleD 2 0.85 ] |> .passed |> Expect.equal True
            , test "fails when the notes average is below 85%" <|
                \_ -> Standing.checkVerdict [ attempt Attempt.LevelCheck scaleC 1 0.9, attempt Attempt.LevelCheck scaleD 2 0.7 ] |> .passed |> Expect.equal False
            , test "fails when the timing average is below 85%" <|
                \_ ->
                    Standing.checkVerdict [ withTiming (Just 0.5) (attempt Attempt.LevelCheck scaleC 1 1) ]
                        |> .passed
                        |> Expect.equal False
            , test "leaves an attempt without timing out of the timing average" <|
                \_ ->
                    Standing.checkVerdict [ withTiming Nothing (attempt Attempt.LevelCheck scaleC 1 1), withTiming (Just 0.9) (attempt Attempt.LevelCheck scaleD 2 1) ]
                        |> .passed
                        |> Expect.equal True
            , test "fails when no attempt has a timing score" <|
                \_ -> Standing.checkVerdict [ withTiming Nothing (attempt Attempt.LevelCheck scaleC 1 1) ] |> .passed |> Expect.equal False
            , test "fails without attempts" <|
                \_ -> Standing.checkVerdict [] |> .passed |> Expect.equal False
            , test "lists items whose own notes score was below the pass mark, even when the check passes" <|
                \_ ->
                    Standing.checkVerdict [ attempt Attempt.LevelCheck scaleC 1 1, attempt Attempt.LevelCheck scaleD 2 0.8, attempt Attempt.LevelCheck scaleE 3 1 ]
                        |> .fellShort
                        |> Expect.equal [ Item.id scaleD ]
            , test "lists no item when all reach the pass mark" <|
                \_ -> Standing.checkVerdict [ attempt Attempt.LevelCheck scaleC 1 0.85 ] |> .fellShort |> Expect.equal []
            , describe "for the check chosen from Level 8"
                [ test "passes when every pick is played well" <|
                    \_ -> Standing.checkVerdict (checkAttempts (always 0.95)) |> .passed |> Expect.equal True
                , test "lists the one pick played poorly" <|
                    \_ ->
                        Standing.checkVerdict
                            (checkAttempts
                                (\index ->
                                    if index == 2 then
                                        0.5

                                    else
                                        0.95
                                )
                            )
                            |> .fellShort
                            |> Expect.equal (List.map Item.id (List.take 1 (List.drop 2 levelEightPicks)))
                ]
            ]
        ]


levelEightPicks : List Item
levelEightPicks =
    Check.choose (Random.initialSeed 42) (Requirements.forLevel 8) |> Tuple.first


{-| A level check attempt of each Level 8 pick, with the notes score given for its position.
-}
checkAttempts : (Int -> Float) -> List Attempt
checkAttempts notesAt =
    List.indexedMap (\index pick -> attempt Attempt.LevelCheck pick (index * 1000) (notesAt index)) levelEightPicks


withTiming : Maybe Float -> Attempt -> Attempt
withTiming timing base =
    { base | timing = timing }
