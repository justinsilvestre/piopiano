module Scales.Kind exposing (Kind(..), id, name)

{-| The kinds of scale and arpeggio that ABRSM requires and the app can judge, each introduced at the level that first asks for it.
A level check plays one example of each kind its level asks for.
-}


type Kind
    = ScaleOneHand
    | ContraryMotionScale
    | ArpeggioOneHand
    | ScaleHandsTogether
    | ChromaticScale
    | ChromaticContraryMotionScale
    | ArpeggioHandsTogether
    | HarmonicMinorScale
    | ChromaticScaleHandsTogether
    | DiminishedSeventh
    | DominantSeventh
    | MelodicMinorScale
    | ScalesAThirdApart
    | ScaleInThirds
    | ArpeggioFirstInversion
    | ScalesASixthApart
    | ScaleInSixths
    | ChromaticScaleASixthApart
    | WholeToneScale
    | ArpeggioSecondInversion


id : Kind -> String
id kind =
    case kind of
        ScaleOneHand ->
            "scale-one-hand"

        ContraryMotionScale ->
            "contrary-motion-scale"

        ArpeggioOneHand ->
            "arpeggio-one-hand"

        ScaleHandsTogether ->
            "scale-hands-together"

        ChromaticScale ->
            "chromatic-scale"

        ChromaticContraryMotionScale ->
            "chromatic-contrary-motion-scale"

        ArpeggioHandsTogether ->
            "arpeggio-hands-together"

        HarmonicMinorScale ->
            "harmonic-minor-scale"

        ChromaticScaleHandsTogether ->
            "chromatic-scale-hands-together"

        DiminishedSeventh ->
            "diminished-seventh"

        DominantSeventh ->
            "dominant-seventh"

        MelodicMinorScale ->
            "melodic-minor-scale"

        ScalesAThirdApart ->
            "scales-a-third-apart"

        ScaleInThirds ->
            "scale-in-thirds"

        ArpeggioFirstInversion ->
            "arpeggio-first-inversion"

        ScalesASixthApart ->
            "scales-a-sixth-apart"

        ScaleInSixths ->
            "scale-in-sixths"

        ChromaticScaleASixthApart ->
            "chromatic-scale-a-sixth-apart"

        WholeToneScale ->
            "whole-tone-scale"

        ArpeggioSecondInversion ->
            "arpeggio-second-inversion"


{-| The kind's name as a heading, in the plural.
-}
name : Kind -> String
name kind =
    case kind of
        ScaleOneHand ->
            "Scales, one hand"

        ContraryMotionScale ->
            "Contrary-motion scales"

        ArpeggioOneHand ->
            "Arpeggios, one hand"

        ScaleHandsTogether ->
            "Scales, hands together"

        ChromaticScale ->
            "Chromatic scales"

        ChromaticContraryMotionScale ->
            "Chromatic contrary-motion scales"

        ArpeggioHandsTogether ->
            "Arpeggios, hands together"

        HarmonicMinorScale ->
            "Harmonic minor scales"

        ChromaticScaleHandsTogether ->
            "Chromatic scales, hands together"

        DiminishedSeventh ->
            "Diminished sevenths"

        DominantSeventh ->
            "Dominant sevenths"

        MelodicMinorScale ->
            "Melodic minor scales"

        ScalesAThirdApart ->
            "Scales a third apart"

        ScaleInThirds ->
            "Scales in thirds, one hand"

        ArpeggioFirstInversion ->
            "Arpeggios in first inversion"

        ScalesASixthApart ->
            "Scales a sixth apart"

        ScaleInSixths ->
            "Scales in sixths, one hand"

        ChromaticScaleASixthApart ->
            "Chromatic scales a sixth apart"

        WholeToneScale ->
            "Whole-tone scales"

        ArpeggioSecondInversion ->
            "Arpeggios in second inversion"
