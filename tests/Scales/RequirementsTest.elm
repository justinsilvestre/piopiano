module Scales.RequirementsTest exposing (suite)

import Expect
import List.Extra
import Scales.Item as Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Kind as Kind exposing (Kind)
import Scales.Level as Level
import Scales.Requirements as Requirements
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Scales.Requirements"
        [ countTests
        , kindIntroductionTests
        , cellTests
        , idTests
        , goldenIdTests
        , minorFormTests
        ]


countTests : Test
countTests =
    describe "forLevel asks for as many items of each kind as the table gives"
        (List.map
            (\( level, expected ) ->
                test ("at " ++ Level.name level) <|
                    \_ ->
                        kindCounts level
                            |> Expect.equal expected
            )
            [ ( 0, [ ( Kind.ScaleOneHand, 4 ), ( Kind.ContraryMotionScale, 1 ), ( Kind.ArpeggioOneHand, 4 ) ] )
            , ( 1, [ ( Kind.ScaleOneHand, 8 ), ( Kind.ContraryMotionScale, 1 ), ( Kind.ArpeggioOneHand, 4 ), ( Kind.ScaleHandsTogether, 1 ) ] )
            , ( 2
              , [ ( Kind.ScaleOneHand, 8 ), ( Kind.ContraryMotionScale, 1 ), ( Kind.ArpeggioOneHand, 8 ), ( Kind.ScaleHandsTogether, 4 ), ( Kind.ChromaticScale, 2 ) ]
              )
            , ( 3
              , [ ( Kind.ScaleOneHand, 8 )
                , ( Kind.ContraryMotionScale, 1 )
                , ( Kind.ArpeggioOneHand, 8 )
                , ( Kind.ScaleHandsTogether, 4 )
                , ( Kind.ChromaticContraryMotionScale, 1 )
                , ( Kind.ArpeggioHandsTogether, 4 )
                , ( Kind.HarmonicMinorScale, 6 )
                ]
              )
            , ( 4
              , [ ( Kind.ScaleOneHand, 10 )
                , ( Kind.ContraryMotionScale, 2 )
                , ( Kind.ArpeggioOneHand, 10 )
                , ( Kind.ScaleHandsTogether, 4 )
                , ( Kind.ArpeggioHandsTogether, 4 )
                , ( Kind.HarmonicMinorScale, 7 )
                , ( Kind.ChromaticScaleHandsTogether, 1 )
                ]
              )
            , ( 5
              , [ ( Kind.ScaleOneHand, 4 )
                , ( Kind.ContraryMotionScale, 2 )
                , ( Kind.ScaleHandsTogether, 10 )
                , ( Kind.ChromaticContraryMotionScale, 1 )
                , ( Kind.ArpeggioHandsTogether, 12 )
                , ( Kind.HarmonicMinorScale, 8 )
                , ( Kind.DiminishedSeventh, 2 )
                ]
              )
            , ( 6
              , [ ( Kind.ContraryMotionScale, 8 )
                , ( Kind.ScaleHandsTogether, 12 )
                , ( Kind.ArpeggioHandsTogether, 8 )
                , ( Kind.HarmonicMinorScale, 8 )
                , ( Kind.ChromaticScaleHandsTogether, 2 )
                , ( Kind.DiminishedSeventh, 2 )
                , ( Kind.DominantSeventh, 4 )
                , ( Kind.MelodicMinorScale, 4 )
                ]
              )
            , ( 7
              , [ ( Kind.ContraryMotionScale, 8 )
                , ( Kind.ScaleHandsTogether, 12 )
                , ( Kind.ChromaticContraryMotionScale, 1 )
                , ( Kind.HarmonicMinorScale, 12 )
                , ( Kind.DiminishedSeventh, 2 )
                , ( Kind.DominantSeventh, 4 )
                , ( Kind.MelodicMinorScale, 4 )
                , ( Kind.ScalesAThirdApart, 8 )
                , ( Kind.ScaleInThirds, 2 )
                , ( Kind.ArpeggioFirstInversion, 8 )
                ]
              )
            , ( 8
              , [ ( Kind.ContraryMotionScale, 8 )
                , ( Kind.ScaleHandsTogether, 12 )
                , ( Kind.HarmonicMinorScale, 12 )
                , ( Kind.DiminishedSeventh, 2 )
                , ( Kind.DominantSeventh, 4 )
                , ( Kind.MelodicMinorScale, 4 )
                , ( Kind.ScaleInThirds, 2 )
                , ( Kind.ScalesASixthApart, 8 )
                , ( Kind.ScaleInSixths, 2 )
                , ( Kind.ChromaticScaleASixthApart, 1 )
                , ( Kind.WholeToneScale, 2 )
                , ( Kind.ArpeggioSecondInversion, 8 )
                ]
              )
            ]
        )


kindIntroductionTests : Test
kindIntroductionTests =
    test "forLevel introduces each kind at the level the soundness criterion gives" <|
        \_ ->
            List.map (\kind -> ( Kind.id kind, firstLevelOf kind )) allKinds
                |> Expect.equal
                    (List.map (\( kind, level ) -> ( Kind.id kind, Just level ))
                        [ ( Kind.ScaleOneHand, 0 )
                        , ( Kind.ContraryMotionScale, 0 )
                        , ( Kind.ArpeggioOneHand, 0 )
                        , ( Kind.ScaleHandsTogether, 1 )
                        , ( Kind.ChromaticScale, 2 )
                        , ( Kind.ChromaticContraryMotionScale, 3 )
                        , ( Kind.ArpeggioHandsTogether, 3 )
                        , ( Kind.HarmonicMinorScale, 3 )
                        , ( Kind.ChromaticScaleHandsTogether, 4 )
                        , ( Kind.DiminishedSeventh, 5 )
                        , ( Kind.DominantSeventh, 6 )
                        , ( Kind.MelodicMinorScale, 6 )
                        , ( Kind.ScalesAThirdApart, 7 )
                        , ( Kind.ScaleInThirds, 7 )
                        , ( Kind.ArpeggioFirstInversion, 7 )
                        , ( Kind.ScalesASixthApart, 8 )
                        , ( Kind.ScaleInSixths, 8 )
                        , ( Kind.ChromaticScaleASixthApart, 8 )
                        , ( Kind.WholeToneScale, 8 )
                        , ( Kind.ArpeggioSecondInversion, 8 )
                        ]
                    )


cellTests : Test
cellTests =
    describe "forLevel asks for"
        (List.map
            (\( label, level, expected ) ->
                test (label ++ " at " ++ Level.name level) <|
                    \_ ->
                        List.member expected (Requirements.forLevel level)
                            |> Expect.equal True
                            |> Expect.onFail (Item.id expected ++ " is missing")
            )
            [ ( "the D minor scale with the left hand, in the natural form", 0, oneHand (Scale (Minor Natural)) (natural D) LeftHand (Octaves 1) )
            , ( "the C major contrary-motion scale over a fifth", 0, together Contrary (Scale Major) (natural C) (natural C) Fifth )
            , ( "the D minor arpeggio with the right hand over a fifth", 0, oneHand (Arpeggio (Minor Natural) RootPosition) (natural D) RightHand Fifth )
            , ( "the F major scale with the left hand", 1, oneHand (Scale Major) (natural F) LeftHand (Octaves 2) )
            , ( "the C major scale with hands together", 1, together Similar (Scale Major) (natural C) (natural C) (Octaves 1) )
            , ( "the C major contrary-motion scale over an octave", 1, together Contrary (Scale Major) (natural C) (natural C) (Octaves 1) )
            , ( "the A minor arpeggio with the left hand", 1, oneHand (Arpeggio (Minor Natural) RootPosition) (natural A) LeftHand (Octaves 1) )
            , ( "the D minor scale with hands together, in the natural form", 2, together Similar (Scale (Minor Natural)) (natural D) (natural D) (Octaves 2) )
            , ( "the chromatic scale from D with the left hand", 2, oneHand Chromatic (natural D) LeftHand (Octaves 1) )
            , ( "the E minor arpeggio with the right hand", 2, oneHand (Arpeggio (Minor Natural) RootPosition) (natural E) RightHand (Octaves 2) )
            , ( "the C harmonic minor scale with the right hand", 3, oneHand (Scale (Minor Harmonic)) (natural C) RightHand (Octaves 2) )
            , ( "the E major contrary-motion scale", 3, together Contrary (Scale Major) (natural E) (natural E) (Octaves 2) )
            , ( "the chromatic contrary-motion scale from D", 3, together Contrary Chromatic (natural D) (natural D) (Octaves 1) )
            , ( "the G minor arpeggio with hands together", 3, together Similar (Arpeggio (Minor Natural) RootPosition) (natural G) (natural G) (Octaves 2) )
            , ( "the E♭ major arpeggio with the left hand", 3, oneHand (Arpeggio Major RootPosition) (flat E) LeftHand (Octaves 2) )
            , ( "the F♯ major scale with the left hand", 4, oneHand (Scale Major) (sharp F) LeftHand (Octaves 2) )
            , ( "the C harmonic minor contrary-motion scale", 4, together Contrary (Scale (Minor Harmonic)) (natural C) (natural C) (Octaves 2) )
            , ( "the chromatic scale from F♯ with hands together", 4, together Similar Chromatic (sharp F) (sharp F) (Octaves 2) )
            , ( "the A♭ major arpeggio with the right hand", 4, oneHand (Arpeggio Major RootPosition) (flat A) RightHand (Octaves 2) )
            , ( "the F harmonic minor scale with the left hand", 5, oneHand (Scale (Minor Harmonic)) (natural F) LeftHand (Octaves 2) )
            , ( "the E♭ harmonic minor scale with hands together", 5, together Similar (Scale (Minor Harmonic)) (flat E) (flat E) (Octaves 2) )
            , ( "the C♯ harmonic minor contrary-motion scale", 5, together Contrary (Scale (Minor Harmonic)) (sharp C) (sharp C) (Octaves 2) )
            , ( "the chromatic contrary-motion scale from F♯ and A♯", 5, together Contrary Chromatic (sharp F) (sharp A) (Octaves 2) )
            , ( "the F minor arpeggio with hands together", 5, together Similar (Arpeggio (Minor Natural) RootPosition) (natural F) (natural F) (Octaves 2) )
            , ( "the diminished seventh from B with the left hand", 5, oneHand DiminishedSeventh (natural B) LeftHand (Octaves 2) )
            , ( "the G♯ melodic minor scale with hands together", 6, together Similar (Scale (Minor Melodic)) (sharp G) (sharp G) (Octaves 4) )
            , ( "the G♯ harmonic minor scale with hands together", 6, together Similar (Scale (Minor Harmonic)) (sharp G) (sharp G) (Octaves 4) )
            , ( "the B harmonic minor contrary-motion scale", 6, together Contrary (Scale (Minor Harmonic)) (natural B) (natural B) (Octaves 2) )
            , ( "the chromatic scale from G♯ with hands together", 6, together Similar Chromatic (sharp G) (sharp G) (Octaves 4) )
            , ( "the A♭ major arpeggio with hands together", 6, together Similar (Arpeggio Major RootPosition) (flat A) (flat A) (Octaves 4) )
            , ( "the dominant seventh in F", 6, together Similar DominantSeventh (natural F) (natural F) (Octaves 4) )
            , ( "the diminished seventh from G♯", 6, together Similar DiminishedSeventh (sharp G) (sharp G) (Octaves 4) )
            , ( "the B♭ melodic minor scale with hands together", 7, together Similar (Scale (Minor Melodic)) (flat B) (flat B) (Octaves 4) )
            , ( "the D♭ major scale a third apart", 7, item (Scale Major) (flat D) (Together Similar { left = flat D, right = natural F }) (Octaves 4) )
            , ( "the E harmonic minor scale a third apart", 7, item (Scale (Minor Harmonic)) (natural E) (Together Similar { left = natural E, right = natural G }) (Octaves 4) )
            , ( "the C♯ harmonic minor contrary-motion scale", 7, together Contrary (Scale (Minor Harmonic)) (sharp C) (sharp C) (Octaves 2) )
            , ( "the chromatic contrary-motion scale from C♯ and E", 7, together Contrary Chromatic (sharp C) (natural E) (Octaves 2) )
            , ( "the B♭ minor arpeggio in first inversion", 7, together Similar (Arpeggio (Minor Natural) FirstInversion) (flat B) (flat B) (Octaves 4) )
            , ( "the G major scale in thirds with the left hand", 7, oneHand ScaleInThirds (natural G) LeftHand (Octaves 2) )
            , ( "the dominant seventh in D♭", 7, together Similar DominantSeventh (flat D) (flat D) (Octaves 4) )
            , ( "the diminished seventh from E", 7, together Similar DiminishedSeventh (natural E) (natural E) (Octaves 4) )
            , ( "the F♯ melodic minor scale with hands together", 8, together Similar (Scale (Minor Melodic)) (sharp F) (sharp F) (Octaves 4) )
            , ( "the A major scale a sixth apart", 8, item (Scale Major) (natural A) (Together Similar { left = sharp C, right = natural A }) (Octaves 4) )
            , ( "the E♭ harmonic minor scale a sixth apart", 8, item (Scale (Minor Harmonic)) (flat E) (Together Similar { left = flat G, right = flat E }) (Octaves 4) )
            , ( "the chromatic scale a sixth apart from E♭ and C", 8, together Similar Chromatic (flat E) (natural C) (Octaves 4) )
            , ( "the C minor arpeggio in second inversion", 8, together Similar (Arpeggio (Minor Natural) SecondInversion) (natural C) (natural C) (Octaves 4) )
            , ( "the E♭ major scale in thirds with the right hand", 8, oneHand ScaleInThirds (flat E) RightHand (Octaves 2) )
            , ( "the C major scale in sixths with the left hand", 8, oneHand ScaleInSixths (natural C) LeftHand (Octaves 2) )
            , ( "the whole-tone scale from C", 8, together Similar WholeTone (natural C) (natural C) (Octaves 4) )
            , ( "the dominant seventh in F♯", 8, together Similar DominantSeventh (sharp F) (sharp F) (Octaves 4) )
            , ( "the diminished seventh from E♭", 8, together Similar DiminishedSeventh (flat E) (flat E) (Octaves 4) )
            ]
        )


idTests : Test
idTests =
    describe "ids"
        [ test "are unique among the items that differ" <|
            \_ ->
                allItems
                    |> List.Extra.uniqueBy Item.id
                    |> List.length
                    |> Expect.equal (List.length allItems)
        , test "are found again by find" <|
            \_ ->
                allItems
                    |> List.filter (\each -> Requirements.find (Item.id each) /= Just each)
                    |> List.map Item.id
                    |> Expect.equal []
        , test "are not found when unknown" <|
            \_ ->
                Requirements.find "scale.h-major.right.1-octave"
                    |> Expect.equal Nothing
        , test "stay the same when an item recurs at a later level" <|
            \_ ->
                List.member "scale.c-major.contrary.c.2-octaves" (List.map Item.id (Requirements.forLevel 2))
                    |> Expect.equal True
        ]


goldenIdTests : Test
goldenIdTests =
    describe "ids stay as first shipped"
        [ test "at the Initial level" <|
            \_ ->
                idsAt 0
                    |> Expect.equal
                        [ "scale.c-major.right.1-octave"
                        , "scale.c-major.left.1-octave"
                        , "scale.d-natural-minor.right.1-octave"
                        , "scale.d-natural-minor.left.1-octave"
                        , "scale.c-major.contrary.c.fifth"
                        , "arpeggio.c-major.right.fifth"
                        , "arpeggio.c-major.left.fifth"
                        , "arpeggio.d-minor.right.fifth"
                        , "arpeggio.d-minor.left.fifth"
                        ]
        , test "at Level 5" <|
            \_ ->
                idsAt 5
                    |> Expect.equal
                        [ "scale.a-flat-major.right.2-octaves"
                        , "scale.a-flat-major.left.2-octaves"
                        , "scale.f-harmonic-minor.right.2-octaves"
                        , "scale.f-harmonic-minor.left.2-octaves"
                        , "scale.a-major.together.a.2-octaves"
                        , "scale.e-major.together.e.2-octaves"
                        , "scale.b-major.together.b.2-octaves"
                        , "scale.f-sharp-major.together.f-sharp.2-octaves"
                        , "scale.d-flat-major.together.d-flat.2-octaves"
                        , "scale.f-sharp-harmonic-minor.together.f-sharp.2-octaves"
                        , "scale.c-sharp-harmonic-minor.together.c-sharp.2-octaves"
                        , "scale.g-sharp-harmonic-minor.together.g-sharp.2-octaves"
                        , "scale.e-flat-harmonic-minor.together.e-flat.2-octaves"
                        , "scale.b-flat-harmonic-minor.together.b-flat.2-octaves"
                        , "scale.d-flat-major.contrary.d-flat.2-octaves"
                        , "scale.c-sharp-harmonic-minor.contrary.c-sharp.2-octaves"
                        , "chromatic.f-sharp.contrary.left-f-sharp.right-a-sharp.2-octaves"
                        , "arpeggio.a-major.together.a.2-octaves"
                        , "arpeggio.e-major.together.e.2-octaves"
                        , "arpeggio.b-major.together.b.2-octaves"
                        , "arpeggio.f-sharp-major.together.f-sharp.2-octaves"
                        , "arpeggio.a-flat-major.together.a-flat.2-octaves"
                        , "arpeggio.d-flat-major.together.d-flat.2-octaves"
                        , "arpeggio.f-sharp-minor.together.f-sharp.2-octaves"
                        , "arpeggio.c-sharp-minor.together.c-sharp.2-octaves"
                        , "arpeggio.g-sharp-minor.together.g-sharp.2-octaves"
                        , "arpeggio.e-flat-minor.together.e-flat.2-octaves"
                        , "arpeggio.f-minor.together.f.2-octaves"
                        , "arpeggio.b-flat-minor.together.b-flat.2-octaves"
                        , "diminished-seventh.b.right.2-octaves"
                        , "diminished-seventh.b.left.2-octaves"
                        ]
        , test "at Level 8" <|
            \_ ->
                idsAt 8
                    |> Expect.equal
                        [ "scale.c-major.together.c.4-octaves"
                        , "scale.e-flat-major.together.e-flat.4-octaves"
                        , "scale.f-sharp-major.together.f-sharp.4-octaves"
                        , "scale.a-major.together.a.4-octaves"
                        , "scale.c-harmonic-minor.together.c.4-octaves"
                        , "scale.c-melodic-minor.together.c.4-octaves"
                        , "scale.e-flat-harmonic-minor.together.e-flat.4-octaves"
                        , "scale.e-flat-melodic-minor.together.e-flat.4-octaves"
                        , "scale.f-sharp-harmonic-minor.together.f-sharp.4-octaves"
                        , "scale.f-sharp-melodic-minor.together.f-sharp.4-octaves"
                        , "scale.a-harmonic-minor.together.a.4-octaves"
                        , "scale.a-melodic-minor.together.a.4-octaves"
                        , "scale.c-major.together.left-e.right-c.4-octaves"
                        , "scale.e-flat-major.together.left-g.right-e-flat.4-octaves"
                        , "scale.f-sharp-major.together.left-a-sharp.right-f-sharp.4-octaves"
                        , "scale.a-major.together.left-c-sharp.right-a.4-octaves"
                        , "scale.c-harmonic-minor.together.left-e-flat.right-c.4-octaves"
                        , "scale.e-flat-harmonic-minor.together.left-g-flat.right-e-flat.4-octaves"
                        , "scale.f-sharp-harmonic-minor.together.left-a.right-f-sharp.4-octaves"
                        , "scale.a-harmonic-minor.together.left-c.right-a.4-octaves"
                        , "scale.c-major.contrary.c.2-octaves"
                        , "scale.e-flat-major.contrary.e-flat.2-octaves"
                        , "scale.f-sharp-major.contrary.f-sharp.2-octaves"
                        , "scale.a-major.contrary.a.2-octaves"
                        , "scale.c-harmonic-minor.contrary.c.2-octaves"
                        , "scale.e-flat-harmonic-minor.contrary.e-flat.2-octaves"
                        , "scale.f-sharp-harmonic-minor.contrary.f-sharp.2-octaves"
                        , "scale.a-harmonic-minor.contrary.a.2-octaves"
                        , "chromatic.e-flat.together.left-e-flat.right-c.4-octaves"
                        , "arpeggio-second-inversion.c-major.together.c.4-octaves"
                        , "arpeggio-second-inversion.e-flat-major.together.e-flat.4-octaves"
                        , "arpeggio-second-inversion.f-sharp-major.together.f-sharp.4-octaves"
                        , "arpeggio-second-inversion.a-major.together.a.4-octaves"
                        , "arpeggio-second-inversion.c-minor.together.c.4-octaves"
                        , "arpeggio-second-inversion.e-flat-minor.together.e-flat.4-octaves"
                        , "arpeggio-second-inversion.f-sharp-minor.together.f-sharp.4-octaves"
                        , "arpeggio-second-inversion.a-minor.together.a.4-octaves"
                        , "scale-in-thirds.e-flat.right.2-octaves"
                        , "scale-in-thirds.e-flat.left.2-octaves"
                        , "scale-in-sixths.c.right.2-octaves"
                        , "scale-in-sixths.c.left.2-octaves"
                        , "whole-tone.e-flat.together.e-flat.4-octaves"
                        , "whole-tone.c.together.c.4-octaves"
                        , "dominant-seventh.c.together.c.4-octaves"
                        , "dominant-seventh.e-flat.together.e-flat.4-octaves"
                        , "dominant-seventh.f-sharp.together.f-sharp.4-octaves"
                        , "dominant-seventh.a.together.a.4-octaves"
                        , "diminished-seventh.e-flat.together.e-flat.4-octaves"
                        , "diminished-seventh.c.together.c.4-octaves"
                        ]
        ]


minorFormTests : Test
minorFormTests =
    describe "minorFormsAt"
        (List.map
            (\( level, expected ) ->
                test ("gives the minor forms of " ++ Level.name level) <|
                    \_ ->
                        Requirements.minorFormsAt level
                            |> Expect.equal expected
            )
            [ ( 0, [ Natural ] )
            , ( 2, [ Natural ] )
            , ( 3, [ Harmonic ] )
            , ( 5, [ Harmonic ] )
            , ( 6, [ Harmonic, Melodic ] )
            , ( 8, [ Harmonic, Melodic ] )
            ]
        )


allItems : List Item
allItems =
    List.concatMap Requirements.forLevel Level.all
        |> List.Extra.unique


idsAt : Int -> List String
idsAt level =
    List.map Item.id (Requirements.forLevel level)


kindCounts : Int -> List ( Kind, Int )
kindCounts level =
    allKinds
        |> List.map (\kind -> ( kind, List.Extra.count (Item.kinds >> List.member kind) (Requirements.forLevel level) ))
        |> List.filter (\( _, count ) -> count > 0)


firstLevelOf : Kind -> Maybe Int
firstLevelOf kind =
    List.Extra.find (\level -> List.any (Item.kinds >> List.member kind) (Requirements.forLevel level)) Level.all


allKinds : List Kind
allKinds =
    [ Kind.ScaleOneHand
    , Kind.ContraryMotionScale
    , Kind.ArpeggioOneHand
    , Kind.ScaleHandsTogether
    , Kind.ChromaticScale
    , Kind.ChromaticContraryMotionScale
    , Kind.ArpeggioHandsTogether
    , Kind.HarmonicMinorScale
    , Kind.ChromaticScaleHandsTogether
    , Kind.DiminishedSeventh
    , Kind.DominantSeventh
    , Kind.MelodicMinorScale
    , Kind.ScalesAThirdApart
    , Kind.ScaleInThirds
    , Kind.ArpeggioFirstInversion
    , Kind.ScalesASixthApart
    , Kind.ScaleInSixths
    , Kind.ChromaticScaleASixthApart
    , Kind.WholeToneScale
    , Kind.ArpeggioSecondInversion
    ]


item : Shape -> Spelling -> Hands -> Range -> Item
item shape start hands range =
    { shape = shape, start = start, hands = hands, range = range }


oneHand : Shape -> Spelling -> Hand -> Range -> Item
oneHand shape start hand =
    item shape start (OneHand hand)


together : Motion -> Shape -> Spelling -> Spelling -> Range -> Item
together motion shape left right =
    item shape left (Together motion { left = left, right = right })


natural : Letter -> Spelling
natural letter =
    { letter = letter, alteration = 0 }


sharp : Letter -> Spelling
sharp letter =
    { letter = letter, alteration = 1 }


flat : Letter -> Spelling
flat letter =
    { letter = letter, alteration = -1 }
