module SightReading.OctaveShiftTest exposing (suite)

import Expect
import Fixtures exposing (note, shifted, step)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Step)
import SightReading.OctaveShift as OctaveShift
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.OctaveShift"
        [ describe "choose"
            [ test "moves a right hand above the staff down an octave" <|
                \_ -> Expect.equal (Just ( RightHand, -1 )) (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ note RightHand 84, note RightHand 79 ] ]))
            , test "moves a left hand below the staff up an octave" <|
                \_ -> Expect.equal (Just ( LeftHand, 1 )) (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ note LeftHand 36, note LeftHand 41 ] ]))
            , test "leaves music off leger lines alone" <|
                \_ -> Expect.equal Nothing (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ note RightHand 67, note LeftHand 48 ] ]))
            , test "does not move a hand onto the other hand's notes" <|
                \_ -> Expect.equal Nothing (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ note RightHand 84, note RightHand 69, note LeftHand 57 ] ]))
            , test "does not move a hand that an octave sign already moves" <|
                \_ -> Expect.equal Nothing (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ shifted 1 RightHand 96 ] ]))
            , test "does not move a hand that an octave would not take off leger lines" <|
                \_ -> Expect.equal Nothing (OctaveShift.choose (OctaveShift.placementOf [ step 0 0 [ note RightHand 96, note RightHand 60 ] ]))
            ]
        , describe "combine"
            [ test "gives the placement of all the steps from the placements of each" <|
                \_ ->
                    OctaveShift.combine (List.map (List.singleton >> OctaveShift.placementOf) spread)
                        |> Expect.equal (OctaveShift.placementOf spread)
            ]
        , describe "steps"
            [ test "moves only the given hand's notes" <|
                \_ ->
                    OctaveShift.steps RightHand -1 [ step 0 0 [ note RightHand 84, note LeftHand 48 ] ]
                        |> List.concatMap (.notes >> List.map .midi)
                        |> Expect.equal [ 72, 48 ]
            ]
        ]


{-| Steps whose hands reach leger lines, change clef, and come under an octave sign at different times.
-}
spread : List Step
spread =
    [ step 0 0 [ note RightHand 84, note LeftHand 48 ]
    , step 1 0.25 [ note RightHand 67, note LeftHand 36 ]
    , step 2 0.5 [ shifted 1 RightHand 96 ]
    , step 3 0.75 [ note LeftHand 55 ] |> (\each -> { each | clefs = { upper = Treble, lower = Treble } })
    ]
