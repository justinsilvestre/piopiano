module Scales.FingeringTest exposing (suite)

import Expect
import Scales.Fingering as Fingering
import Scales.Item as Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Level as Level
import Scales.Pitches as Pitches
import Scales.Requirements as Requirements
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Test exposing (Test, describe, test)


spelled : Letter -> Int -> Spelling
spelled letter alteration =
    { letter = letter, alteration = alteration }


oneHand : Hand -> Shape -> Spelling -> Range -> Item
oneHand hand shape start range =
    { shape = shape, start = start, hands = OneHand hand, range = range }


{-| Every finger of the hand, one for each note, in order.
-}
fingersOf : Hand -> Item -> List (Maybe Int)
fingersOf hand item =
    let
        steps =
            Fingering.fingers item (Pitches.steps item)
    in
    case hand of
        RightHand ->
            List.concat steps.right

        LeftHand ->
            List.concat steps.left


printedOf : Item -> List (Maybe Int)
printedOf item =
    let
        steps =
            Pitches.steps item
    in
    Fingering.printed steps.right (Fingering.fingers item steps).right |> List.concat


known : List Int -> List (Maybe Int)
known =
    List.map Just


isFingered : Shape -> Bool
isFingered shape =
    not (List.member shape [ ScaleInThirds, ScaleInSixths, WholeTone ])


suite : Test
suite =
    describe "Scales.Fingering"
        [ describe "fingers"
            [ test "fingers C major in the right hand in groups of three and four, with the little finger at the top" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Scale Major) (spelled C 0) (Octaves 1))
                        |> Expect.equal (known [ 1, 2, 3, 1, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2, 1 ])
            , test "fingers C major in the left hand from the little finger" <|
                \_ ->
                    fingersOf LeftHand (oneHand LeftHand (Scale Major) (spelled C 0) (Octaves 1))
                        |> Expect.equal (known [ 5, 4, 3, 2, 1, 3, 2, 1, 2, 3, 1, 2, 3, 4, 5 ])
            , test "starts B major in the left hand on the fourth finger" <|
                \_ ->
                    fingersOf LeftHand (oneHand LeftHand (Scale Major) (spelled B 0) (Octaves 2))
                        |> List.head
                        |> Expect.equal (Just (Just 4))
            , test "starts B-flat major in the right hand on the fourth finger, as the source prints it first" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Scale Major) (spelled B -1) (Octaves 2))
                        |> List.head
                        |> Expect.equal (Just (Just 4))
            , test "fingers a natural minor scale as the melodic minor coming down" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Scale (Minor Natural)) (spelled A 0) (Octaves 1))
                        |> Expect.equal (known [ 1, 2, 3, 1, 2, 3, 4, 5, 4, 3, 2, 1, 3, 2, 1 ])
            , test "turns at the top of F-sharp melodic minor on the finger of the way down" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Scale (Minor Melodic)) (spelled F 1) (Octaves 1))
                        |> List.drop 7
                        |> List.head
                        |> Expect.equal (Just (Just 3))
            , test "fingers the C major arpeggio in the right hand 1 2 3, with the little finger at the top" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Arpeggio Major RootPosition) (spelled C 0) (Octaves 2))
                        |> Expect.equal (known [ 1, 2, 3, 1, 2, 3, 5, 3, 2, 1, 3, 2, 1 ])
            , test "fingers the C major arpeggio in the left hand 5 4 2 1" <|
                \_ ->
                    fingersOf LeftHand (oneHand LeftHand (Arpeggio Major RootPosition) (spelled C 0) (Octaves 1))
                        |> Expect.equal (known [ 5, 4, 2, 1, 2, 4, 5 ])
            , test "fingers the first inversion of the C major arpeggio in the right hand 1 2 4" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Arpeggio Major FirstInversion) (spelled C 0) (Octaves 1))
                        |> List.take 3
                        |> Expect.equal (known [ 1, 2, 4 ])
            , test "fingers the dominant seventh of C in the right hand 1 2 3 4 from G" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand DominantSeventh (spelled C 0) (Octaves 1))
                        |> List.take 4
                        |> Expect.equal (known [ 1, 2, 3, 4 ])
            , test "leaves the key note that ends a dominant seventh without a finger" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand DominantSeventh (spelled C 0) (Octaves 1))
                        |> List.reverse
                        |> List.head
                        |> Expect.equal (Just Nothing)
            , test "starts the diminished seventh on G-sharp in the right hand on the fourth finger, with the thumb on B" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand DiminishedSeventh (spelled G 1) (Octaves 1))
                        |> List.take 4
                        |> Expect.equal (known [ 4, 1, 2, 3 ])
            , test "fingers a chromatic scale in the right hand with the third finger on black keys and the second on F and C" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand Chromatic (spelled C 0) (Octaves 1))
                        |> List.take 13
                        |> Expect.equal (known [ 1, 3, 1, 3, 1, 2, 3, 1, 3, 1, 3, 1, 2 ])
            , test "starts a chromatic scale on C in the left hand on the fourth finger" <|
                \_ ->
                    fingersOf LeftHand (oneHand LeftHand Chromatic (spelled C 0) (Octaves 1))
                        |> List.head
                        |> Expect.equal (Just (Just 4))
            , test "puts the left hand of a contrary-motion scale over a fifth in five-finger position" <|
                \_ ->
                    fingersOf LeftHand { shape = Scale Major, start = spelled C 0, hands = Together Contrary { left = spelled C 0, right = spelled C 0 }, range = Fifth }
                        |> Expect.equal (known [ 1, 2, 3, 4, 5, 4, 3, 2, 1 ])
            , test "fingers an arpeggio over a fifth 1 3 5 in the right hand" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand (Arpeggio Major RootPosition) (spelled C 0) Fifth)
                        |> Expect.equal (known [ 1, 3, 5, 3, 1 ])
            , test "gives a scale in thirds no fingering" <|
                \_ ->
                    fingersOf RightHand (oneHand RightHand ScaleInThirds (spelled G 0) (Octaves 2))
                        |> List.all ((==) Nothing)
                        |> Expect.equal True
            , test "fingers every note of every level's scales and arpeggios that have a source fingering" <|
                \_ ->
                    List.concatMap Requirements.forLevel Level.all
                        |> List.filter (\item -> isFingered item.shape)
                        |> List.filter (\item -> List.member Nothing (unresolved item))
                        |> List.map Item.id
                        |> Expect.equal []
            ]
        , describe "printed"
            [ test "prints the first and last fingers, the turn, and the fingers on either side of each thumb crossing" <|
                \_ ->
                    printedOf (oneHand RightHand (Scale Major) (spelled C 0) (Octaves 1))
                        |> Expect.equal [ Just 1, Nothing, Just 3, Just 1, Nothing, Nothing, Nothing, Just 5, Nothing, Nothing, Nothing, Just 1, Just 3, Nothing, Just 1 ]
            ]
        ]


{-| Every finger of both hands, leaving out the key note that ends a dominant seventh.
-}
unresolved : Item -> List (Maybe Int)
unresolved item =
    let
        dropLast fingers =
            if item.shape == DominantSeventh then
                List.take (List.length fingers - 1) fingers

            else
                fingers
    in
    dropLast (fingersOf RightHand item) ++ dropLast (fingersOf LeftHand item)
