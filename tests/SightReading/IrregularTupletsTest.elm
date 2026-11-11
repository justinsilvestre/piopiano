module SightReading.IrregularTupletsTest exposing (suite)

import Expect
import Fixtures exposing (inTime, lasting, step, valued)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Note, Step)
import SightReading.IrregularTuplets as IrregularTuplets
import Test exposing (Test, describe, test)


{-| A tuplet of `count` notes of the given value played in the time of `normal` of them, as steps from the start of a measure of 4/4.
-}
tuplet : Int -> Int -> NoteValue -> List Step
tuplet count normal value =
    let
        written =
            valueLength value

        length =
            written * toFloat normal / toFloat count
    in
    List.range 0 (count - 1)
        |> List.map (\index -> step index (toFloat index * length) [ inTuplet count value length (60 + index) ])


inTuplet : Int -> NoteValue -> Float -> Int -> Note
inTuplet count value length midi =
    lasting length RightHand midi |> (\plain -> { plain | value = value, tuplet = Just count })


valueLength : NoteValue -> Float
valueLength value =
    case value of
        Eighth ->
            0.125

        Sixteenth ->
            0.0625

        _ ->
            0.25


suite : Test
suite =
    describe "SightReading.IrregularTuplets.longest"
        [ test "counts eleven eighth notes in the time of six, which do not fall a whole number to each quarter-note beat" <|
            \_ ->
                IrregularTuplets.longest (tuplet 11 6 Eighth)
                    |> Expect.equal 11
        , test "counts twenty-two eighth notes in the time of twelve" <|
            \_ ->
                IrregularTuplets.longest (tuplet 22 12 Eighth)
                    |> Expect.equal 22
        , test "leaves out triplets" <|
            \_ ->
                IrregularTuplets.longest (tuplet 3 2 Eighth)
                    |> Expect.equal 0
        , test "leaves out a group that falls a whole number to each beat, such as nine eighth notes over three beats" <|
            \_ ->
                IrregularTuplets.longest (tuplet 9 6 Eighth)
                    |> Expect.equal 0
        , test "leaves out five sixteenth notes in the time of four, which fill one beat" <|
            \_ ->
                IrregularTuplets.longest (tuplet 5 4 Sixteenth)
                    |> Expect.equal 0
        , test "counts beats in the time signature's own note value, so that eleven eighth notes over three quarter notes count in 6/4" <|
            \_ ->
                IrregularTuplets.longest (List.map (inTime 6 4) (tuplet 11 6 Eighth))
                    |> Expect.equal 11
        , test "leaves out notes outside tuplets" <|
            \_ ->
                IrregularTuplets.longest [ step 0 0 [ valued Eighth 0 RightHand 60 ] ]
                    |> Expect.equal 0
        , test "leaves out a tuplet note tied on beyond its written length" <|
            \_ ->
                IrregularTuplets.longest [ step 0 0 [ inTuplet 11 Eighth 0.3 60 ] ]
                    |> Expect.equal 0
        , test "leaves out a tuplet note tied in from before" <|
            \_ ->
                IrregularTuplets.longest [ step 0 0 [ inTuplet 11 Eighth (0.75 / 11) 60 |> (\held -> { held | tiedFromPrevious = True }) ] ]
                    |> Expect.equal 0
        ]
