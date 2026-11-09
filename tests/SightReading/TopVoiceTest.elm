module SightReading.TopVoiceTest exposing (suite)

import Expect
import Fixtures exposing (handRest, lasting, note, resting, step, tied)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import SightReading.TopVoice as TopVoice
import Test exposing (Test, describe, test)


midisOf : List Step -> List (List Int)
midisOf =
    List.map (.notes >> List.map .midi)


suite : Test
suite =
    describe "SightReading.TopVoice.steps"
        [ test "keeps the highest note of a right-hand chord" <|
            \_ -> Expect.equal [ [ 67 ] ] (midisOf (TopVoice.steps [ step 0 0 [ note RightHand 60, note RightHand 67, note RightHand 64 ] ]))
        , test "keeps the left hand's notes" <|
            \_ -> Expect.equal [ [ 67, 48, 55 ] ] (midisOf (TopVoice.steps [ step 0 0 [ note RightHand 60, note RightHand 67, note LeftHand 48, note LeftHand 55 ] ]))
        , test "leaves out a lower voice that moves under a held note" <|
            \_ ->
                Expect.equal [ [ 72 ], [] ]
                    (midisOf (TopVoice.steps [ step 0 0 [ lasting 0.5 RightHand 72, note RightHand 60 ], step 1 0.25 [ note RightHand 62 ] ]))
        , test "takes a lower voice's note where the upper voice is silent" <|
            \_ ->
                Expect.equal [ [ 72 ], [ 62 ] ]
                    (midisOf (TopVoice.steps [ step 0 0 [ note RightHand 72, lasting 0.5 RightHand 60 ], step 1 0.25 [ note RightHand 62 ] ]))
        , test "keeps the continuation of a kept note's tie" <|
            \_ ->
                Expect.equal [ [ 72 ], [ 72 ] ]
                    (midisOf (TopVoice.steps [ step 0 0 [ lasting 0.5 RightHand 72, note RightHand 60 ], step 1 0.25 [ tied RightHand 72 ] ]))
        , test "leaves out the continuation of a tie whose note was left out" <|
            \_ ->
                Expect.equal [ [ 72 ], [] ]
                    (midisOf (TopVoice.steps [ step 0 0 [ note RightHand 72, lasting 0.5 RightHand 60 ], step 1 0.25 [ tied RightHand 60 ] ]))
        , test "keeps the continuation of a tie whose note comes before the steps" <|
            \_ -> Expect.equal [ [ 72 ] ] (midisOf (TopVoice.steps [ step 0 0 [ tied RightHand 72, note RightHand 60 ] ]))
        , test "keeps the continuation of a kept note that ends where it begins" <|
            \_ ->
                Expect.equal [ [ 72 ], [ 72 ] ]
                    (midisOf (TopVoice.steps [ step 0 0 [ note RightHand 72, note RightHand 60 ], step 1 0.25 [ tied RightHand 72, note RightHand 64 ] ]))
        , test "leaves out a right-hand rest while a kept note sounds" <|
            \_ ->
                TopVoice.steps [ step 0 0 [ lasting 0.5 RightHand 72 ], resting 1 0.25 [ handRest RightHand Quarter ] ]
                    |> List.map (.rests >> List.length)
                    |> Expect.equal [ 0, 0 ]
        ]
