module Scales.ItemTest exposing (suite)

import Expect
import Scales.Item as Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Kind as Kind
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Scales.Item"
        [ idTests
        , nameTests
        , kindTests
        ]


idTests : Test
idTests =
    describe "id"
        [ test "names a one-hand scale by its key, hand, and range" <|
            \_ ->
                Item.id (oneHand (Scale Major) (natural C) RightHand (Octaves 1))
                    |> Expect.equal "scale.c-major.right.1-octave"
        , test "names the minor form and both hands' starting note" <|
            \_ ->
                Item.id (together Similar (Scale (Minor Harmonic)) (natural D) (natural D) (Octaves 4))
                    |> Expect.equal "scale.d-harmonic-minor.together.d.4-octaves"
        , test "names a natural minor form too" <|
            \_ ->
                Item.id (oneHand (Scale (Minor Natural)) (natural D) LeftHand (Octaves 1))
                    |> Expect.equal "scale.d-natural-minor.left.1-octave"
        , test "names each hand's starting note when they differ" <|
            \_ ->
                Item.id (together Contrary Chromatic (sharp F) (sharp A) (Octaves 2))
                    |> Expect.equal "chromatic.f-sharp.contrary.left-f-sharp.right-a-sharp.2-octaves"
        , test "names an arpeggio's inversion but not its minor form" <|
            \_ ->
                Item.id (together Similar (Arpeggio (Minor Natural) FirstInversion) (flat B) (flat B) (Octaves 4))
                    |> Expect.equal "arpeggio-first-inversion.b-flat-minor.together.b-flat.4-octaves"
        , test "names a range over a fifth" <|
            \_ ->
                Item.id (together Contrary (Scale Major) (natural C) (natural C) Fifth)
                    |> Expect.equal "scale.c-major.contrary.c.fifth"
        ]


nameTests : Test
nameTests =
    describe "name"
        [ test "names a scale with hands together as the feature description does" <|
            \_ ->
                Item.name (together Similar (Scale Major) (natural G) (natural G) (Octaves 2))
                    |> Expect.equal "G major scale, hands together, two octaves"
        , test "leaves out the natural minor form" <|
            \_ ->
                Item.name (oneHand (Scale (Minor Natural)) (natural D) RightHand (Octaves 1))
                    |> Expect.equal "D minor scale, right hand, one octave"
        , test "names the melodic minor form" <|
            \_ ->
                Item.name (together Similar (Scale (Minor Melodic)) (sharp G) (sharp G) (Octaves 4))
                    |> Expect.equal "G♯ melodic minor scale, hands together, four octaves"
        , test "names contrary motion over a fifth" <|
            \_ ->
                Item.name (together Contrary (Scale Major) (natural C) (natural C) Fifth)
                    |> Expect.equal "C major scale, hands together in contrary motion, over a fifth"
        , test "names a scale a third apart" <|
            \_ ->
                Item.name (together Similar (Scale (Minor Harmonic)) (sharp C) (natural E) (Octaves 4))
                    |> Expect.equal "C♯ harmonic minor scale, hands together a third apart, four octaves"
        , test "names a scale a sixth apart" <|
            \_ ->
                Item.name { shape = Scale Major, start = natural C, hands = Together Similar { left = natural E, right = natural C }, range = Octaves 4 }
                    |> Expect.equal "C major scale, hands together a sixth apart, four octaves"
        , test "names a chromatic scale's starting note" <|
            \_ ->
                Item.name (oneHand Chromatic (natural D) LeftHand (Octaves 1))
                    |> Expect.equal "Chromatic scale from D, left hand, one octave"
        , test "names each hand's note when a chromatic scale's hands start apart" <|
            \_ ->
                Item.name (together Contrary Chromatic (sharp F) (sharp A) (Octaves 2))
                    |> Expect.equal "Chromatic scale in contrary motion a third apart, left hand from F♯ and right hand from A♯, two octaves"
        , test "names a chromatic scale a sixth apart" <|
            \_ ->
                Item.name (together Similar Chromatic (flat E) (natural C) (Octaves 4))
                    |> Expect.equal "Chromatic scale a sixth apart, left hand from E♭ and right hand from C, four octaves"
        , test "names an arpeggio's inversion" <|
            \_ ->
                Item.name (together Similar (Arpeggio Major SecondInversion) (sharp F) (sharp F) (Octaves 4))
                    |> Expect.equal "F♯ major arpeggio in second inversion, hands together, four octaves"
        , test "names a dominant seventh by its key" <|
            \_ ->
                Item.name (together Similar DominantSeventh (flat A) (flat A) (Octaves 4))
                    |> Expect.equal "Dominant seventh in A♭, hands together, four octaves"
        , test "names a diminished seventh by its starting note" <|
            \_ ->
                Item.name (oneHand DiminishedSeventh (natural B) RightHand (Octaves 2))
                    |> Expect.equal "Diminished seventh from B, right hand, two octaves"
        , test "names a scale in thirds" <|
            \_ ->
                Item.name (oneHand ScaleInThirds (natural G) RightHand (Octaves 2))
                    |> Expect.equal "G major scale in thirds, right hand, two octaves"
        , test "names a whole-tone scale" <|
            \_ ->
                Item.name (together Similar WholeTone (flat E) (flat E) (Octaves 4))
                    |> Expect.equal "Whole-tone scale from E♭, hands together, four octaves"
        ]


kindTests : Test
kindTests =
    describe "kinds"
        [ test "makes a harmonic minor scale with hands together both kinds" <|
            \_ ->
                Item.kinds (together Similar (Scale (Minor Harmonic)) (natural E) (natural E) (Octaves 2))
                    |> Expect.equal [ Kind.ScaleHandsTogether, Kind.HarmonicMinorScale ]
        , test "makes a natural minor scale with one hand only a one-hand scale" <|
            \_ ->
                Item.kinds (oneHand (Scale (Minor Natural)) (natural D) LeftHand (Octaves 1))
                    |> Expect.equal [ Kind.ScaleOneHand ]
        , test "shows a melodic minor scale a sixth apart with scales a sixth apart" <|
            \_ ->
                Item.kinds (together Similar (Scale (Minor Melodic)) (natural E) (natural C) (Octaves 4))
                    |> Expect.equal [ Kind.ScalesASixthApart, Kind.MelodicMinorScale ]
        , test "makes a scale a third apart its own kind" <|
            \_ ->
                Item.kinds (together Similar (Scale Major) (natural G) (natural B) (Octaves 4))
                    |> Expect.equal [ Kind.ScalesAThirdApart ]
        , test "makes a contrary-motion scale its own kind" <|
            \_ ->
                Item.kinds (together Contrary (Scale Major) (natural C) (natural C) Fifth)
                    |> Expect.equal [ Kind.ContraryMotionScale ]
        , test "makes a chromatic scale with one hand a chromatic scale" <|
            \_ ->
                Item.kinds (oneHand Chromatic (natural D) RightHand (Octaves 1))
                    |> Expect.equal [ Kind.ChromaticScale ]
        , test "makes a chromatic scale in contrary motion its own kind" <|
            \_ ->
                Item.kinds (together Contrary Chromatic (natural D) (natural D) (Octaves 1))
                    |> Expect.equal [ Kind.ChromaticContraryMotionScale ]
        , test "makes a chromatic scale with hands together its own kind" <|
            \_ ->
                Item.kinds (together Similar Chromatic (sharp F) (sharp F) (Octaves 2))
                    |> Expect.equal [ Kind.ChromaticScaleHandsTogether ]
        , test "makes a chromatic scale a sixth apart its own kind" <|
            \_ ->
                Item.kinds (together Similar Chromatic (flat E) (natural C) (Octaves 4))
                    |> Expect.equal [ Kind.ChromaticScaleASixthApart ]
        , test "makes an arpeggio with one hand its own kind" <|
            \_ ->
                Item.kinds (oneHand (Arpeggio Major RootPosition) (natural C) LeftHand Fifth)
                    |> Expect.equal [ Kind.ArpeggioOneHand ]
        , test "makes an arpeggio with hands together its own kind" <|
            \_ ->
                Item.kinds (together Similar (Arpeggio Major RootPosition) (natural D) (natural D) (Octaves 2))
                    |> Expect.equal [ Kind.ArpeggioHandsTogether ]
        , test "makes an arpeggio in first inversion its own kind" <|
            \_ ->
                Item.kinds (together Similar (Arpeggio Major FirstInversion) (natural E) (natural E) (Octaves 4))
                    |> Expect.equal [ Kind.ArpeggioFirstInversion ]
        ]


oneHand : Shape -> Spelling -> Hand -> Range -> Item
oneHand shape start hand range =
    { shape = shape, start = start, hands = OneHand hand, range = range }


together : Motion -> Shape -> Spelling -> Spelling -> Range -> Item
together motion shape left right range =
    { shape = shape, start = left, hands = Together motion { left = left, right = right }, range = range }


natural : Letter -> Spelling
natural letter =
    { letter = letter, alteration = 0 }


sharp : Letter -> Spelling
sharp letter =
    { letter = letter, alteration = 1 }


flat : Letter -> Spelling
flat letter =
    { letter = letter, alteration = -1 }
