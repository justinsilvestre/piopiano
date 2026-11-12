module Scales.StaffingTest exposing (suite)

import Expect
import Scales.Pitches exposing (Pitch)
import Scales.Staffing as Staffing exposing (Clef(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..))
import Test exposing (Test, describe, test)


natural : Letter -> Int -> Pitch
natural letter octave =
    { spelling = { letter = letter, alteration = 0 }, octave = octave }


suite : Test
suite =
    describe "Scales.Staffing.forMeasures"
        [ describe "for the right hand"
            [ test "writes notes around middle C in the treble clef without an octave sign" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural C 4, natural C 5 ] ]
                        |> Expect.equal [ { clef = Treble, octaveShift = 0 } ]
            , test "writes a note on three leger lines above the staff without an octave sign" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural G 5, natural E 6 ] ]
                        |> Expect.equal [ { clef = Treble, octaveShift = 0 } ]
            , test "writes a note beyond three leger lines above the staff under an 8va sign" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural G 5, natural G 6 ] ]
                        |> Expect.equal [ { clef = Treble, octaveShift = 1 } ]
            , test "chooses for each measure separately" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural C 7 ], [ natural C 5 ] ]
                        |> List.map .octaveShift
                        |> Expect.equal [ 1, 0 ]
            , test "writes notes far below the treble staff in the bass clef rather than under an 8vb sign" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural G 2, natural C 4 ] ]
                        |> Expect.equal [ { clef = Bass, octaveShift = 0 } ]
            , test "writes notes far below the bass staff under an 8vb sign" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural C 1, natural C 2 ] ]
                        |> Expect.equal [ { clef = Bass, octaveShift = -1 } ]
            , test "keeps the bass clef on the way up until the notes no longer fit it" <|
                \_ ->
                    Staffing.forMeasures RightHand [ [ natural G 2, natural C 3 ], [ natural C 4, natural A 4 ], [ natural C 5, natural C 6 ] ]
                        |> List.map .clef
                        |> Expect.equal [ Bass, Bass, Treble ]
            ]
        , describe "for the left hand"
            [ test "writes a note beyond three leger lines below the staff under an 8vb sign" <|
                \_ ->
                    Staffing.forMeasures LeftHand [ [ natural C 1, natural C 2 ] ]
                        |> Expect.equal [ { clef = Bass, octaveShift = -1 } ]
            , test "writes notes far above the bass staff in the treble clef rather than under an 8va sign" <|
                \_ ->
                    Staffing.forMeasures LeftHand [ [ natural C 4, natural C 5 ] ]
                        |> Expect.equal [ { clef = Treble, octaveShift = 0 } ]
            , test "writes notes far above the treble staff under an 8va sign" <|
                \_ ->
                    Staffing.forMeasures LeftHand [ [ natural C 6, natural C 7 ] ]
                        |> Expect.equal [ { clef = Treble, octaveShift = 1 } ]
            , test "keeps the treble clef while the notes fit it" <|
                \_ ->
                    Staffing.forMeasures LeftHand [ [ natural C 4, natural C 6 ], [ natural C 5, natural A 3 ] ]
                        |> List.map .clef
                        |> Expect.equal [ Treble, Treble ]
            , test "goes back to the bass clef when the notes no longer fit the treble clef" <|
                \_ ->
                    Staffing.forMeasures LeftHand [ [ natural C 4, natural C 6 ], [ natural C 3, natural C 2 ] ]
                        |> List.map .clef
                        |> Expect.equal [ Treble, Bass ]
            ]
        ]
