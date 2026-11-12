module Scales.Fingering exposing (Steps, fingers, printed)

{-| The finger that plays each note of a scale or arpeggio, and which of them the score prints.
Fingers are numbered from 1 for the thumb to 5 for the little finger. Scales in thirds, scales in sixths, and whole-tone scales have no fingering.
-}

import List.Extra
import Scales.FingeringRules as Rules
import Scales.Item exposing (Item, Range(..), Shape(..))
import Scales.Pitch as Pitch exposing (Direction(..), Pitch)
import Score.Hand exposing (Hand(..))


type alias Steps a =
    { right : List (List a), left : List (List a) }


{-| Each hand's fingers, step by step, in the shape of its steps. A note without a fingering has `Nothing`.
-}
fingers : Item -> Steps Pitch -> Steps (Maybe Int)
fingers item steps =
    { right = forHand item RightHand steps.right, left = forHand item LeftHand steps.left }


{-| Keeps only the fingers a score prints: those of the first and last notes, of each note where the line turns,
and of the two notes on either side of each place where a finger passes under or over another.
-}
printed : List (List Pitch) -> List (List (Maybe Int)) -> List (List (Maybe Int))
printed steps fingered =
    case ( singleNotes steps, List.map (List.head >> Maybe.andThen identity) fingered |> allKnown ) of
        ( Just notes, Just line ) ->
            List.indexedMap (\index finger -> [ keepIf (isPrinted (List.map Pitch.midi notes) line index) finger ]) line

        _ ->
            fingered


forHand : Item -> Hand -> List (List Pitch) -> List (List (Maybe Int))
forHand item hand steps =
    case ( singleNotes steps, Rules.fingerOf item hand ) of
        ( Just notes, Just fingerOf ) ->
            if item.range == Fifth then
                List.map (\finger -> [ Just finger ]) (fiveFinger hand notes)

            else
                List.map2 fingerOf (directions notes) notes
                    |> fixOuterEnd item.shape hand notes
                    |> fixChromaticInnerEnd item.shape hand notes
                    |> List.map (\finger -> [ Just finger ])
                    |> dropDominantResolution item.shape

        _ ->
            List.map (List.map (always Nothing)) steps


{-| A five-finger position puts one finger on each key from the lowest note up: the thumb first in the right hand and the little finger first in the left.
An arpeggio within it takes every other finger.
-}
fiveFinger : Hand -> List Pitch -> List Int
fiveFinger hand notes =
    let
        keys =
            List.map Pitch.midi notes |> List.Extra.unique |> List.sort

        spacing =
            if List.length keys <= 3 then
                2

            else
                1

        rank pitch =
            List.Extra.elemIndex (Pitch.midi pitch) keys |> Maybe.withDefault 0
    in
    List.map (\pitch -> fingerAt hand spacing (rank pitch)) notes


fingerAt : Hand -> Int -> Int -> Int
fingerAt hand spacing rank =
    case hand of
        RightHand ->
            1 + spacing * rank

        LeftHand ->
            5 - spacing * rank


{-| The direction the line moves in as it leaves each note; the last note keeps the direction it arrived in.
-}
directions : List Pitch -> List Direction
directions notes =
    let
        keys =
            List.map Pitch.midi notes

        leaving =
            List.map2 (\from to -> directionBetween from to) keys (List.drop 1 keys)
    in
    leaving ++ List.take 1 (List.reverse leaving ++ [ Up ])


directionBetween : Int -> Int -> Direction
directionBetween from to =
    if to >= from then
        Up

    else
        Down


{-| The note farthest from the body, the right hand's highest and the left hand's lowest, is not played with the thumb:
in an arpeggio the little finger takes it, and in a scale the finger after its neighbor's.
-}
fixOuterEnd : Shape -> Hand -> List Pitch -> List Int -> List Int
fixOuterEnd shape hand notes line =
    let
        outer =
            extremeIndices (outerExtreme hand) notes

        neighborOf index =
            case List.Extra.getAt (index - 1) line of
                Just finger ->
                    finger

                Nothing ->
                    List.Extra.getAt (index + 1) line |> Maybe.withDefault 4
    in
    List.indexedMap
        (\index finger ->
            if finger == 1 && List.member index outer then
                if isChordShape shape then
                    5

                else
                    min 5 (neighborOf index + 1)

            else
                finger
        )
        line


{-| A chromatic scale starts and ends on its note nearest the body with the thumb, where its rule would give the second finger.
-}
fixChromaticInnerEnd : Shape -> Hand -> List Pitch -> List Int -> List Int
fixChromaticInnerEnd shape hand notes line =
    if shape == Chromatic then
        let
            inner =
                extremeIndices (innerExtreme hand) notes
        in
        List.indexedMap
            (\index finger ->
                if finger == 2 && List.member index inner then
                    1

                else
                    finger
            )
            line

    else
        line


{-| The key note a dominant seventh resolves to is not in the source's fingering, so it gets none.
-}
dropDominantResolution : Shape -> List (List (Maybe Int)) -> List (List (Maybe Int))
dropDominantResolution shape line =
    if shape == DominantSeventh then
        List.take (List.length line - 1) line ++ [ [ Nothing ] ]

    else
        line


isChordShape : Shape -> Bool
isChordShape shape =
    case shape of
        Arpeggio _ _ ->
            True

        DominantSeventh ->
            True

        DiminishedSeventh ->
            True

        _ ->
            False


outerExtreme : Hand -> List Int -> Maybe Int
outerExtreme hand =
    case hand of
        RightHand ->
            List.maximum

        LeftHand ->
            List.minimum


innerExtreme : Hand -> List Int -> Maybe Int
innerExtreme hand =
    case hand of
        RightHand ->
            List.minimum

        LeftHand ->
            List.maximum


extremeIndices : (List Int -> Maybe Int) -> List Pitch -> List Int
extremeIndices extreme notes =
    let
        keys =
            List.map Pitch.midi notes
    in
    case extreme keys of
        Just key ->
            List.Extra.elemIndices key keys

        Nothing ->
            []


singleNotes : List (List Pitch) -> Maybe (List Pitch)
singleNotes steps =
    List.foldr
        (\step rest ->
            case ( step, rest ) of
                ( [ note ], Just notes ) ->
                    Just (note :: notes)

                _ ->
                    Nothing
        )
        (Just [])
        steps


allKnown : List (Maybe Int) -> Maybe (List Int)
allKnown =
    List.foldr (Maybe.map2 (::)) (Just [])


isPrinted : List Int -> List Int -> Int -> Bool
isPrinted keys line index =
    let
        isCrossing offset =
            case ( List.Extra.getAt index line, List.Extra.getAt (index + offset) line ) of
                ( Just finger, Just neighbor ) ->
                    abs (finger - neighbor) /= 1

                _ ->
                    False

        isTurn =
            case ( List.Extra.getAt (index - 1) keys, List.Extra.getAt index keys, List.Extra.getAt (index + 1) keys ) of
                ( Just before, Just key, Just after ) ->
                    compare key before == compare key after

                _ ->
                    False
    in
    index == 0 || index == List.length line - 1 || isTurn || isCrossing -1 || isCrossing 1


keepIf : Bool -> Int -> Maybe Int
keepIf condition finger =
    if condition then
        Just finger

    else
        Nothing
