module Scales.Pitches exposing (Pitch, steps)

{-| The notes of a scale or arpeggio, spelled as they are written, up through its range and back down.
-}

import Scales.Item exposing (Hands(..), Inversion(..), Item, Motion(..), Range(..), Shape(..))
import Scales.Ladder as Ladder exposing (Ladder)
import Scales.Pitch as Pitch exposing (Direction(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Spelling)


{-| A written note: its spelling and its octave, numbered so that middle C is in octave 4.
-}
type alias Pitch =
    Pitch.Pitch


{-| Each hand's steps in order, each step the notes struck together: one note, or two in a scale in thirds or sixths.
A hand that does not play has no steps.
-}
steps : Item -> { right : List (List Pitch), left : List (List Pitch) }
steps item =
    let
        lowest =
            registers item.range
    in
    case item.hands of
        OneHand RightHand ->
            { right = line item item.start Up lowest.right, left = [] }

        OneHand LeftHand ->
            { right = [], left = line item item.start Up lowest.left }

        Together Similar starts ->
            together (line item starts.left Up lowest.left) (line item starts.right Up) 1

        Together Contrary starts ->
            together (line item starts.left Down lowest.contrary) (line item starts.right Up) 0


{-| The lowest MIDI note number (middle C is 60) on which each kind of line may start; it starts within the octave from there.
`left` serves a left hand alone and the left hand in similar motion, whose right hand starts an octave higher;
in contrary motion, both hands start from `contrary`.
-}
registers : Range -> { right : Int, left : Int, contrary : Int }
registers range =
    case range of
        Octaves 2 ->
            { right = 55, left = 43, contrary = 55 }

        Octaves 4 ->
            { right = 43, left = 31, contrary = 55 }

        _ ->
            { right = 60, left = 48, contrary = 55 }


{-| Places the right hand's first note within the octave from `gap` semitones above the left hand's first note.
-}
together : List (List Pitch) -> (Int -> List (List Pitch)) -> Int -> { right : List (List Pitch), left : List (List Pitch) }
together left right gap =
    let
        leftStart =
            List.head left |> Maybe.andThen List.head |> Maybe.map Pitch.midi |> Maybe.withDefault 60
    in
    { right = right (leftStart + gap), left = left }


{-| A hand's steps from its starting note, going first in the given direction and coming back.
The line is moved by whole octaves so that its starting note lies within the octave from the given MIDI note number.
-}
line : Item -> Spelling -> Direction -> Int -> List (List Pitch)
line item handStart direction lowest =
    let
        ladder =
            Ladder.forShape item.shape item.start handStart

        first =
            startRung item ladder handStart

        last =
            first + sign direction * span item.range item.shape ladder

        rungs =
            List.map (Tuple.pair direction) (between first last)
                ++ List.map (Tuple.pair (opposite direction)) (List.drop 1 (between last first))

        octaves =
            Pitch.floorDiv (lowest - Pitch.midi (ladder.at direction first) + 11) 12
    in
    List.map (\( way, rung ) -> stepAt item.shape ladder way rung) rungs
        |> endOn item
        |> List.map (List.map (Pitch.transpose octaves))


{-| Where a hand's line starts. A hand given the item's own start note begins where the shape begins: on the key note,
on the third or fifth of an inverted arpeggio, or on the dominant of a dominant seventh. A hand given another note begins on that note.
-}
startRung : Item -> Ladder -> Spelling -> Int
startRung item ladder handStart =
    if handStart == item.start then
        case item.shape of
            Arpeggio _ FirstInversion ->
                1

            Arpeggio _ SecondInversion ->
                2

            _ ->
                0

    else
        Ladder.rungOf ladder handStart |> Maybe.withDefault 0


{-| How many rungs the line climbs: a number of octaves, or to the fifth note above the start.
-}
span : Range -> Shape -> Ladder -> Int
span range shape ladder =
    case ( range, shape ) of
        ( Octaves octaves, _ ) ->
            octaves * ladder.perOctave

        ( Fifth, Arpeggio _ _ ) ->
            2

        ( Fifth, _ ) ->
            4


{-| The notes struck together at a rung: in thirds the rung is the lower note, and in sixths the upper.
-}
stepAt : Shape -> Ladder -> Direction -> Int -> List Pitch
stepAt shape ladder direction rung =
    case shape of
        ScaleInThirds ->
            [ ladder.at direction rung, ladder.at direction (rung + 2) ]

        ScaleInSixths ->
            [ ladder.at direction (rung - 5), ladder.at direction rung ]

        _ ->
            [ ladder.at direction rung ]


{-| A dominant seventh ends on the key note, the step above the leading note it reaches last, in place of the note it began on.
-}
endOn : Item -> List (List Pitch) -> List (List Pitch)
endOn item notes =
    case item.shape of
        DominantSeventh ->
            let
                leadingNote =
                    List.drop (List.length notes - 2) notes |> List.concat |> List.head
            in
            case leadingNote of
                Just pitch ->
                    let
                        keyNote =
                            { spelling = item.start, octave = 4 }
                    in
                    List.take (List.length notes - 1) notes ++ [ [ Pitch.transpose (Pitch.floorDiv (Pitch.midi pitch - Pitch.midi keyNote) 12 + 1) keyNote ] ]

                Nothing ->
                    notes

        _ ->
            notes


between : Int -> Int -> List Int
between from to =
    if from <= to then
        List.range from to

    else
        List.reverse (List.range to from)


sign : Direction -> Int
sign direction =
    case direction of
        Up ->
            1

        Down ->
            -1


opposite : Direction -> Direction
opposite direction =
    case direction of
        Up ->
            Down

        Down ->
            Up
