module Page.ExerciseViewTest exposing (suite)

import Expect
import Fixtures exposing (step, valued)
import Page.ExerciseView as ExerciseView
import Score.Hand exposing (Hand(..))
import Score.KeySignature exposing (Mode(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.ExerciseView"
        [ describe "inputCheckText"
            [ test "invites the user to play a key before any is heard" <|
                \_ -> ExerciseView.inputCheckText Nothing |> Expect.equal "Play any key to check your keyboard"
            , test "names the last note heard" <|
                \_ -> ExerciseView.inputCheckText (Just 61) |> Expect.equal "✓ Heard C♯4"
            ]
        , describe "keyText"
            [ test "names a minor key found from the notes when the score does not state the mode" <|
                \_ -> ExerciseView.keyText dMinorTune |> Expect.equal (Just "D minor")
            , test "names the mode the score states" <|
                \_ -> ExerciseView.keyText (withMode Major dMinorTune) |> Expect.equal (Just "F major")
            , test "names nothing for an excerpt without steps" <|
                \_ -> ExerciseView.keyText [] |> Expect.equal Nothing
            ]
        ]


{-| Two measures of 4/4 in D minor, written with one flat: a tune in the right hand over D and A in the left.
-}
dMinorTune : List Step
dMinorTune =
    [ step 0 0 [ valued Half 0 RightHand 62, valued Whole 0 LeftHand 50 ]
    , step 1 0.5 [ valued Quarter 0 RightHand 65 ]
    , step 2 0.75 [ valued Quarter 0 RightHand 69 ]
    , step 3 1 [ valued Quarter 0 RightHand 61, valued Whole 0 LeftHand 45 ]
    , step 4 1.25 [ valued Quarter 0 RightHand 64 ]
    , step 5 1.5 [ valued Half 0 RightHand 62 ]
    ]
        |> List.map (\given -> { given | keySignature = { fifths = -1, mode = Nothing } })


withMode : Mode -> List Step -> List Step
withMode mode =
    List.map (\given -> { given | keySignature = { fifths = given.keySignature.fifths, mode = Just mode } })
