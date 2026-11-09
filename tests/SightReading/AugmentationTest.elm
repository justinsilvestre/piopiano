module SightReading.AugmentationTest exposing (suite)

import Expect
import Fixtures exposing (handRest, inTime, resting, step, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import SightReading.Augmentation as Augmentation
import Test exposing (Test, describe, test)


{-| A step in 2/4 at the given time, striking one note of the given value in the right hand.
-}
inTwoFour : Float -> NoteValue -> Step
inTwoFour timestamp value =
    step 0 timestamp [ valued value 0 RightHand 60 ] |> inTime 2 4


firstOf : Maybe (List Step) -> Maybe Step
firstOf =
    Maybe.andThen List.head


suite : Test
suite =
    describe "SightReading.Augmentation"
        [ describe "timeSignature"
            [ test "rewrites 2/4 as 4/4" <|
                \_ -> Expect.equal (Just { beats = 4, beatType = 4 }) (Augmentation.timeSignature { beats = 2, beatType = 4 })
            , test "rewrites 3/8 as 3/4" <|
                \_ -> Expect.equal (Just { beats = 3, beatType = 4 }) (Augmentation.timeSignature { beats = 3, beatType = 8 })
            , test "leaves 3/4 alone" <|
                \_ -> Expect.equal Nothing (Augmentation.timeSignature { beats = 3, beatType = 4 })
            ]
        , describe "steps"
            [ test "doubles a note's written value" <|
                \_ -> Expect.equal (Just [ Eighth ]) (Augmentation.steps [ inTwoFour 0 Sixteenth ] |> firstOf |> Maybe.map (.notes >> List.map .value))
            , test "doubles a note's length" <|
                \_ -> Expect.equal (Just [ 0.125 ]) (Augmentation.steps [ inTwoFour 0 Sixteenth ] |> firstOf |> Maybe.map (.notes >> List.map .durationWholeNotes))
            , test "doubles the time at which a step begins" <|
                \_ -> Expect.equal (Just 1) (Augmentation.steps [ inTwoFour 0.5 Eighth ] |> firstOf |> Maybe.map .timestamp)
            , test "rewrites the meter" <|
                \_ -> Expect.equal (Just { beats = 4, beatType = 4 }) (Augmentation.steps [ inTwoFour 0 Eighth ] |> firstOf |> Maybe.map .timeSignature)
            , test "counts the beat of the new meter" <|
                \_ -> Expect.equal (Just 0.25) (Augmentation.steps [ step 0 0 [ valued Eighth 0 RightHand 60 ] |> inTime 3 8 ] |> firstOf |> Maybe.map .beatLength)
            , test "doubles a rest's value" <|
                \_ -> Expect.equal (Just [ Quarter ]) (Augmentation.steps [ resting 0 0 [ handRest RightHand Eighth ] |> inTime 2 4 ] |> firstOf |> Maybe.map (.rests >> List.map .value))
            , test "refuses a whole note, which has no written double" <|
                \_ -> Expect.equal Nothing (Augmentation.steps [ inTwoFour 0 Whole ])
            , test "refuses a meter it does not rewrite" <|
                \_ -> Expect.equal Nothing (Augmentation.steps [ step 0 0 [ valued Eighth 0 RightHand 60 ] |> inTime 3 4 ])
            ]
        ]
