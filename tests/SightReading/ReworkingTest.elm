module SightReading.ReworkingTest exposing (suite)

import Expect
import Fixtures exposing (chord, note, step)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Ornament(..))
import Score.Step exposing (Note)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Reworking as Reworking
import Test exposing (Test, describe, test)


trilled : Hand -> Int -> Note
trilled hand midi =
    let
        plain =
            note hand midi
    in
    { plain | ornament = Just Trill }


adaptationsOf : List Score.Step.Step -> List (List Adaptation)
adaptationsOf steps =
    Reworking.lightened { adaptations = [ TopVoiceOnly ], steps = steps } |> List.map .adaptations


suite : Test
suite =
    describe "SightReading.Reworking.lightened"
        [ test "adds nothing to plain music" <|
            \_ -> Expect.equal [] (adaptationsOf [ step 0 0 [ note RightHand 67, note LeftHand 48 ] ])
        , test "takes away ornaments and thins chords together, after the reworking's own adaptations" <|
            \_ ->
                Expect.equal [ [ TopVoiceOnly, OrnamentsRemoved, ThinnedChords ] ]
                    (adaptationsOf [ step 0 0 (trilled RightHand 67 :: chord LeftHand [ 48, 52, 55 ]) ])
        , test "moves a hand off leger lines both alone and after the removals" <|
            \_ ->
                Expect.equal [ [ TopVoiceOnly, ThinnedChords ], [ TopVoiceOnly, OctaveShift RightHand -1 ], [ TopVoiceOnly, ThinnedChords, OctaveShift RightHand -1 ] ]
                    (adaptationsOf [ step 0 0 (note RightHand 88 :: chord LeftHand [ 48, 52, 55 ]) ])
        , test "moves a hand off leger lines on its own when nothing else is needed" <|
            \_ ->
                Expect.equal [ [ TopVoiceOnly, OctaveShift RightHand -1 ] ]
                    (adaptationsOf [ step 0 0 [ note RightHand 88, note LeftHand 48 ] ])
        ]
