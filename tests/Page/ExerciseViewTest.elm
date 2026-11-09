module Page.ExerciseViewTest exposing (suite)

import Expect
import Page.ExerciseView as ExerciseView
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.ExerciseView.inputCheckText"
        [ test "invites the user to play a key before any is heard" <|
            \_ -> ExerciseView.inputCheckText Nothing |> Expect.equal "Play any key to check your keyboard"
        , test "names the last note heard" <|
            \_ -> ExerciseView.inputCheckText (Just 61) |> Expect.equal "✓ Heard C♯4"
        ]
