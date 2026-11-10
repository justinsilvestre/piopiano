module SightReading.ChordThinningTest exposing (suite)

import Expect
import Fixtures exposing (chord, note, step)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)
import SightReading.ChordThinning as ChordThinning
import Test exposing (Test, describe, test)


midisOf : List Step -> List (List Int)
midisOf =
    List.map (.notes >> List.map .midi)


inVoice : Int -> Note -> Note
inVoice voice given =
    { given | voice = voice }


suite : Test
suite =
    describe "SightReading.ChordThinning"
        [ describe "steps"
            [ test "keeps the outer notes of a chord of three or more" <|
                \_ -> Expect.equal [ [ 60, 72 ] ] (midisOf (ChordThinning.steps [ step 0 0 (chord RightHand [ 64, 60, 72, 67 ]) ]))
            , test "thins each hand's chord on its own" <|
                \_ -> Expect.equal [ [ 60, 67, 48, 55 ] ] (midisOf (ChordThinning.steps [ step 0 0 (chord RightHand [ 60, 64, 67 ] ++ chord LeftHand [ 48, 52, 55 ]) ]))
            , test "leaves a two-note chord whole" <|
                \_ -> Expect.equal [ [ 60, 67 ] ] (midisOf (ChordThinning.steps [ step 0 0 (chord RightHand [ 60, 67 ]) ]))
            , test "thins each voice's chord on its own" <|
                \_ ->
                    Expect.equal [ [ 72, 60, 67 ] ]
                        (midisOf (ChordThinning.steps [ step 0 0 (note RightHand 72 :: List.map (inVoice 2) (chord RightHand [ 60, 64, 67 ])) ]))
            ]
        , describe "hasThickChords"
            [ test "finds a chord of three notes in one hand" <|
                \_ -> Expect.equal True (ChordThinning.hasThickChords [ step 0 0 (chord LeftHand [ 48, 52, 55 ]) ])
            , test "does not count notes of both hands together" <|
                \_ -> Expect.equal False (ChordThinning.hasThickChords [ step 0 0 (chord RightHand [ 60, 64 ] ++ chord LeftHand [ 48 ]) ])
            ]
        ]
