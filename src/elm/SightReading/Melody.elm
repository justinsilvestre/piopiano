module SightReading.Melody exposing (Part, commonestFigure, figureOf, handsToReadAlone, melodyHand, outerMidi, stepwiseShare)

{-| Tells a hand's part that carries a melody from one that accompanies it,
so that a hand read alone is the tune and not a bass line or a broken chord.
-}

import Dict
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Note, Step)


{-| The hand that carries the melody of a passage both hands play, given the measurements of the right hand and then of the left.
The right hand carries it unless it plays an accompanying figure, such as a broken chord, while the left hand moves mostly by step.
A tune that leaps often, as many folk tunes do, therefore still counts as the right hand's melody.
-}
melodyHand : Part a -> Part a -> Hand
melodyHand right left =
    if isAccompanyingFigure right && left.stepwiseShare >= leastStepwiseShareInMelody then
        LeftHand

    else
        RightHand


{-| The hands that may each be read alone: the hand carrying the melody, and also the left hand when it plays a tune of its own
under a right-hand melody that keeps moving, as in a canon or a tune passed between the hands.
-}
handsToReadAlone : Part a -> Part a -> List Hand
handsToReadAlone right left =
    case melodyHand right left of
        RightHand ->
            if isMovingMelody right && left.stepwiseShare >= leastStepwiseShareInSecondTune then
                [ RightHand, LeftHand ]

            else
                [ RightHand ]

        LeftHand ->
            [ LeftHand ]


{-| The measurements of a hand's part that tell a melody from an accompaniment.
-}
type alias Part a =
    { a | stepwiseShare : Float, notesPerMeasure : Float }


isAccompanyingFigure : Part a -> Bool
isAccompanyingFigure hand =
    hand.stepwiseShare < mostStepwiseShareInFigure && hand.notesPerMeasure >= fewestNotesPerMeasureInPart


isMovingMelody : Part a -> Bool
isMovingMelody hand =
    hand.stepwiseShare >= leastStepwiseShareInMelody && hand.notesPerMeasure >= fewestNotesPerMeasureInPart


{-| A melody moves by step at least this often. Bass lines, broken chords, and figures around a held pedal note mostly leap.
-}
leastStepwiseShareInMelody : Float
leastStepwiseShareInMelody =
    0.5


{-| A left-hand tune read alone beside a right-hand melody moves by step at least this often, so that a bass line that walks now and then is not taken for one.
-}
leastStepwiseShareInSecondTune : Float
leastStepwiseShareInSecondTune =
    0.7


{-| An accompanying figure in the right hand, such as a broken chord, moves by step less often than this.
-}
mostStepwiseShareInFigure : Float
mostStepwiseShareInFigure =
    0.2


{-| A hand that plays fewer notes a measure than this mostly holds or rests, as one voice of a fugue does while another enters,
so it is neither an accompanying figure nor a moving melody.
-}
fewestNotesPerMeasureInPart : Float
fewestNotesPerMeasureInPart =
    2


{-| The share of the moves to a new pitch, along the highest notes of the right hand or the lowest of the left, that go up or down by a whole or half step.
-}
stepwiseShare : Hand -> List Step -> Float
stepwiseShare hand steps =
    let
        moves =
            List.filterMap (outerMidi hand) steps
                |> List.Extra.groupWhile (==)
                |> List.map Tuple.first
                |> pairwiseDifferences
    in
    if List.isEmpty moves then
        0

    else
        toFloat (List.length (List.filter (\move -> abs move <= 2) moves)) / toFloat (List.length moves)


{-| The most measures that play the same figure, its rhythm and the direction and size of each move counting, wherever it starts.
Moves are sized as a repeat, a step, a third, or larger, so that a figure moved to another degree of the scale still counts as the same.
Measures in which the hand strikes nothing are left out.
-}
commonestFigure : Hand -> List Step -> Int
commonestFigure hand steps =
    List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps
        |> List.map (\( first, rest ) -> figureOf hand (first :: rest))
        |> List.filter (not << List.isEmpty)
        |> List.foldl (\figure -> Dict.update figure (Maybe.withDefault 0 >> (+) 1 >> Just)) Dict.empty
        |> Dict.values
        |> List.maximum
        |> Maybe.withDefault 0


{-| The figure a hand plays in a measure: for each strike, where it falls in the measure, its shortest note, and the size and direction of the move to it.
-}
figureOf : Hand -> List Step -> List ( Int, Int, Int )
figureOf hand steps =
    let
        struckSteps =
            List.filter (not << List.isEmpty << struck hand) steps

        sizes =
            0 :: (List.filterMap (outerMidi hand) struckSteps |> pairwiseDifferences |> List.map sizeOf)
    in
    List.map2 (\step size -> ( ticks (step.timestamp - step.measureStart), ticks (shortestOf hand step), size )) struckSteps sizes


sizeOf : Int -> Int
sizeOf move =
    let
        size =
            if abs move == 0 then
                0

            else if abs move <= 2 then
                1

            else if abs move <= 4 then
                2

            else
                3
    in
    if move < 0 then
        negate size

    else
        size


shortestOf : Hand -> Step -> Float
shortestOf hand step =
    List.map .durationWholeNotes (struck hand step) |> List.minimum |> Maybe.withDefault 0


{-| The note of a step that carries a hand's line: its highest struck note for the right hand, and its lowest for the left.
-}
outerMidi : Hand -> Step -> Maybe Int
outerMidi hand step =
    let
        midis =
            List.map .midi (struck hand step)
    in
    case hand of
        RightHand ->
            List.maximum midis

        LeftHand ->
            List.minimum midis


struck : Hand -> Step -> List Note
struck hand step =
    List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes


pairwiseDifferences : List Int -> List Int
pairwiseDifferences values =
    List.map2 (-) (List.drop 1 values) values


ticks : Float -> Int
ticks wholeNotes =
    round (wholeNotes * 192)
