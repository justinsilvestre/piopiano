module FixturesTest exposing (suite)

import Expect
import Fixtures exposing (articulated, handRest, inTime, note, resting, step, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Articulation(..), NoteValue(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Fixtures"
        [ describe "note"
            [ test "spells a black key with a sharp" <|
                \_ -> Expect.equal { letter = "F", alter = 1 } (note RightHand 66).spelling
            ]
        , describe "valued"
            [ test "lasts as long as its value and dots" <|
                \_ -> Expect.within (Expect.Absolute 1.0e-9) 0.75 (valued Half 1 RightHand 60).durationWholeNotes
            ]
        , describe "articulated"
            [ test "carries its articulations" <|
                \_ -> Expect.equal [ Staccato ] (articulated [ Staccato ] RightHand 60).articulations
            ]
        , describe "resting"
            [ test "holds the given rests and no notes" <|
                \_ ->
                    resting 0 0 [ handRest LeftHand Half ]
                        |> (\given -> ( given.notes, List.map .durationWholeNotes given.rests ))
                        |> Expect.equal ( [], [ 0.5 ] )
            ]
        , describe "inTime"
            [ test "sets the beat length from the time signature" <|
                \_ -> Expect.within (Expect.Absolute 1.0e-9) 0.125 (inTime 6 8 (step 0 0 [])).beatLength
            ]
        ]
