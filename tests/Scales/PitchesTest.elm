module Scales.PitchesTest exposing (suite)

import Expect
import Scales.Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Pitches as Pitches exposing (Pitch)
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Test exposing (Test, describe, test)


natural : Letter -> Spelling
natural letter =
    { letter = letter, alteration = 0 }


sharp : Letter -> Spelling
sharp letter =
    { letter = letter, alteration = 1 }


flat : Letter -> Spelling
flat letter =
    { letter = letter, alteration = -1 }


item : Shape -> Spelling -> Hands -> Range -> Item
item shape start hands range =
    { shape = shape, start = start, hands = hands, range = range }


rightHand : Shape -> Spelling -> Range -> Item
rightHand shape start range =
    item shape start (OneHand RightHand) range


{-| Writes each step as its notes joined by "+", each note as its letter, accidentals, and octave, such as "F##4" or "Bb3".
-}
written : List (List Pitch) -> List String
written =
    List.map (List.map noteName >> String.join "+")


noteName : Pitch -> String
noteName pitch =
    letterName pitch.spelling.letter
        ++ (if pitch.spelling.alteration > 0 then
                String.repeat pitch.spelling.alteration "#"

            else
                String.repeat (negate pitch.spelling.alteration) "b"
           )
        ++ String.fromInt pitch.octave


letterName : Letter -> String
letterName letter =
    case letter of
        C ->
            "C"

        D ->
            "D"

        E ->
            "E"

        F ->
            "F"

        G ->
            "G"

        A ->
            "A"

        B ->
            "B"


right : Item -> List String
right =
    Pitches.steps >> .right >> written


left : Item -> List String
left =
    Pitches.steps >> .left >> written


upAndDown : String -> List String
upAndDown notes =
    let
        up =
            String.words notes
    in
    up ++ List.drop 1 (List.reverse up)


suite : Test
suite =
    describe "Scales.Pitches.steps"
        [ describe "for scales with one hand"
            [ test "plays C major over one octave up and back down" <|
                \_ ->
                    right (rightHand (Scale Major) (natural C) (Octaves 1))
                        |> Expect.equal (upAndDown "C4 D4 E4 F4 G4 A4 B4 C5")
            , test "plays D natural minor with a B flat and a C natural" <|
                \_ ->
                    right (rightHand (Scale (Minor Natural)) (natural D) (Octaves 1))
                        |> Expect.equal (upAndDown "D4 E4 F4 G4 A4 Bb4 C5 D5")
            , test "plays D harmonic minor with a C sharp both ways" <|
                \_ ->
                    right (rightHand (Scale (Minor Harmonic)) (natural D) (Octaves 1))
                        |> Expect.equal (upAndDown "D4 E4 F4 G4 A4 Bb4 C#5 D5")
            , test "plays D melodic minor with a raised sixth and seventh going up and natural ones coming down" <|
                \_ ->
                    right (rightHand (Scale (Minor Melodic)) (natural D) (Octaves 1))
                        |> Expect.equal (String.words "D4 E4 F4 G4 A4 B4 C#5 D5 C5 Bb4 A4 G4 F4 E4 D4")
            , test "spells the seventh of G sharp harmonic minor as F double sharp" <|
                \_ ->
                    right (rightHand (Scale (Minor Harmonic)) (sharp G) (Octaves 1))
                        |> Expect.equal (upAndDown "G#4 A#4 B4 C#5 D#5 E5 F##5 G#5")
            , test "plays a left-hand scale an octave lower than a right-hand one" <|
                \_ ->
                    left (item (Scale Major) (natural C) (OneHand LeftHand) (Octaves 1))
                        |> Expect.equal (upAndDown "C3 D3 E3 F3 G3 A3 B3 C4")
            ]
        , describe "for the number of steps"
            [ test "has 15 steps over one octave" <|
                \_ -> List.length (right (rightHand (Scale Major) (natural G) (Octaves 1))) |> Expect.equal 15
            , test "has 29 steps over two octaves" <|
                \_ -> List.length (right (rightHand (Scale Major) (natural G) (Octaves 2))) |> Expect.equal 29
            , test "has 57 steps over four octaves" <|
                \_ -> List.length (right (rightHand (Scale Major) (natural G) (Octaves 4))) |> Expect.equal 57
            ]
        , describe "for chromatic, whole-tone, and diminished-seventh shapes"
            [ test "plays a chromatic scale from D with sharps going up and flats coming down" <|
                \_ ->
                    right (rightHand Chromatic (natural D) (Octaves 1))
                        |> Expect.equal (String.words "D4 D#4 E4 F4 F#4 G4 G#4 A4 A#4 B4 C5 C#5 D5 Db5 C5 B4 Bb4 A4 Ab4 G4 Gb4 F4 E4 Eb4 D4")
            , test "plays a whole-tone scale from C" <|
                \_ ->
                    right (rightHand WholeTone (natural C) (Octaves 1))
                        |> Expect.equal (String.words "C4 D4 E4 F#4 G#4 A#4 C5 Bb4 Ab4 Gb4 E4 D4 C4")
            , test "plays a diminished seventh from B as stacked thirds" <|
                \_ ->
                    right (rightHand DiminishedSeventh (natural B) (Octaves 1))
                        |> Expect.equal (upAndDown "B4 D5 F5 Ab5 B5")
            , test "spells a diminished seventh from B the same way in every octave" <|
                \_ ->
                    right (rightHand DiminishedSeventh (natural B) (Octaves 2))
                        |> Expect.equal (upAndDown "B3 D4 F4 Ab4 B4 D5 F5 Ab5 B5")
            , test "spells a diminished seventh from B flat without double flats" <|
                \_ ->
                    right (rightHand DiminishedSeventh (flat B) (Octaves 1))
                        |> Expect.equal (upAndDown "Bb4 Db5 E5 G5 Bb5")
            ]
        , describe "for arpeggios and sevenths"
            [ test "plays a C major arpeggio over a fifth as the key note, third, and fifth and back" <|
                \_ ->
                    right (rightHand (Arpeggio Major RootPosition) (natural C) Fifth)
                        |> Expect.equal (upAndDown "C4 E4 G4")
            , test "starts a first-inversion arpeggio on the third" <|
                \_ ->
                    right (rightHand (Arpeggio (Minor Harmonic) FirstInversion) (natural A) (Octaves 1))
                        |> Expect.equal (upAndDown "C4 E4 A4 C5")
            , test "starts a second-inversion arpeggio on the fifth" <|
                \_ ->
                    right (rightHand (Arpeggio Major SecondInversion) (natural C) (Octaves 1))
                        |> Expect.equal (upAndDown "G4 C5 E5 G5")
            , test "plays a dominant seventh in D from A and ends on D" <|
                \_ ->
                    right (rightHand DominantSeventh (natural D) (Octaves 1))
                        |> Expect.equal (String.words "A4 C#5 E5 G5 A5 G5 E5 C#5 D5")
            ]
        , describe "for scales in thirds and sixths"
            [ test "plays G major in thirds with the key note as the lower note" <|
                \_ ->
                    right (rightHand ScaleInThirds (natural G) (Octaves 2))
                        |> List.take 3
                        |> Expect.equal [ "G3+B3", "A3+C4", "B3+D4" ]
            , test "plays C major in sixths with the key note as the upper note" <|
                \_ ->
                    right (rightHand ScaleInSixths (natural C) (Octaves 2))
                        |> List.take 3
                        |> Expect.equal [ "E3+C4", "F3+D4", "G3+E4" ]
            , test "comes back to the first step in thirds" <|
                \_ ->
                    right (rightHand ScaleInThirds (natural G) (Octaves 2))
                        |> List.reverse
                        |> List.head
                        |> Expect.equal (Just "G3+B3")
            ]
        , describe "for hands together"
            [ test "plays the right hand of C major in contrary motion over a fifth up from middle C" <|
                \_ ->
                    right (item (Scale Major) (natural C) (Together Contrary { left = natural C, right = natural C }) Fifth)
                        |> Expect.equal (upAndDown "C4 D4 E4 F4 G4")
            , test "plays the left hand of C major in contrary motion over a fifth down from middle C" <|
                \_ ->
                    left (item (Scale Major) (natural C) (Together Contrary { left = natural C, right = natural C }) Fifth)
                        |> Expect.equal (upAndDown "C4 B3 A3 G3 F3")
            , test "plays the hands of a similar-motion scale an octave apart" <|
                \_ ->
                    item (Scale Major) (natural C) (Together Similar { left = natural C, right = natural C }) (Octaves 1)
                        |> (\scale -> ( List.take 2 (left scale), List.take 2 (right scale) ))
                        |> Expect.equal ( [ "C3", "D3" ], [ "C4", "D4" ] )
            , test "starts both hands of a second-inversion arpeggio on the fifth, an octave apart" <|
                \_ ->
                    item (Arpeggio (Minor Natural) SecondInversion) (natural C) (Together Similar { left = natural C, right = natural C }) (Octaves 4)
                        |> (\arpeggio -> ( List.take 2 (left arpeggio), List.take 2 (right arpeggio) ))
                        |> Expect.equal ( [ "G1", "C2" ], [ "G2", "C3" ] )
            , test "starts both hands of a dominant seventh in D on A and ends them on D" <|
                \_ ->
                    item DominantSeventh (natural D) (Together Similar { left = natural D, right = natural D }) (Octaves 4)
                        |> (\seventh -> List.map (\notes -> ( List.head notes, List.head (List.reverse notes) )) [ left seventh, right seventh ])
                        |> Expect.equal [ ( Just "A1", Just "D2" ), ( Just "A2", Just "D3" ) ]
            , test "plays the left hand of the chromatic contrary motion from F sharp down with flats" <|
                \_ ->
                    left (item Chromatic (sharp F) (Together Contrary { left = sharp F, right = sharp A }) (Octaves 2))
                        |> List.take 5
                        |> Expect.equal [ "F#4", "F4", "E4", "Eb4", "D4" ]
            , test "plays the right hand of the chromatic contrary motion from the A sharp above up with sharps" <|
                \_ ->
                    right (item Chromatic (sharp F) (Together Contrary { left = sharp F, right = sharp A }) (Octaves 2))
                        |> List.take 4
                        |> Expect.equal [ "A#4", "B4", "C5", "C#5" ]
            , test "ends the right hand of the chromatic contrary motion on its A sharp" <|
                \_ ->
                    right (item Chromatic (sharp F) (Together Contrary { left = sharp F, right = sharp A }) (Octaves 2))
                        |> List.reverse
                        |> List.head
                        |> Expect.equal (Just "A#4")
            , test "starts a scale a third apart with the right hand a third above the left" <|
                \_ ->
                    item (Scale (Minor Harmonic)) (natural E) (Together Similar { left = natural E, right = natural G }) (Octaves 4)
                        |> (\scale -> ( List.take 2 (left scale), List.take 2 (right scale) ))
                        |> Expect.equal ( [ "E2", "F#2" ], [ "G2", "A2" ] )
            , test "starts a scale a sixth apart with the right hand on the key note a sixth above the left" <|
                \_ ->
                    item (Scale Major) (natural C) (Together Similar { left = natural E, right = natural C }) (Octaves 4)
                        |> (\scale -> ( List.take 2 (left scale), List.take 2 (right scale) ))
                        |> Expect.equal ( [ "E2", "F2" ], [ "C3", "D3" ] )
            ]
        ]
