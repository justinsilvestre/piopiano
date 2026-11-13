/**
 * The kinds of scale and arpeggio that ABRSM requires and the app can judge, each introduced at the level that first asks for it.
 * A level check plays one example of each kind its level asks for.
 */

export type Kind =
  | "ScaleOneHand"
  | "ContraryMotionScale"
  | "ArpeggioOneHand"
  | "ScaleHandsTogether"
  | "ChromaticScale"
  | "ChromaticContraryMotionScale"
  | "ArpeggioHandsTogether"
  | "HarmonicMinorScale"
  | "ChromaticScaleHandsTogether"
  | "DiminishedSeventh"
  | "DominantSeventh"
  | "MelodicMinorScale"
  | "ScalesAThirdApart"
  | "ScaleInThirds"
  | "ArpeggioFirstInversion"
  | "ScalesASixthApart"
  | "ScaleInSixths"
  | "ChromaticScaleASixthApart"
  | "WholeToneScale"
  | "ArpeggioSecondInversion";

export function id(kind: Kind): string {
  switch (kind) {
    case "ScaleOneHand":
      return "scale-one-hand";
    case "ContraryMotionScale":
      return "contrary-motion-scale";
    case "ArpeggioOneHand":
      return "arpeggio-one-hand";
    case "ScaleHandsTogether":
      return "scale-hands-together";
    case "ChromaticScale":
      return "chromatic-scale";
    case "ChromaticContraryMotionScale":
      return "chromatic-contrary-motion-scale";
    case "ArpeggioHandsTogether":
      return "arpeggio-hands-together";
    case "HarmonicMinorScale":
      return "harmonic-minor-scale";
    case "ChromaticScaleHandsTogether":
      return "chromatic-scale-hands-together";
    case "DiminishedSeventh":
      return "diminished-seventh";
    case "DominantSeventh":
      return "dominant-seventh";
    case "MelodicMinorScale":
      return "melodic-minor-scale";
    case "ScalesAThirdApart":
      return "scales-a-third-apart";
    case "ScaleInThirds":
      return "scale-in-thirds";
    case "ArpeggioFirstInversion":
      return "arpeggio-first-inversion";
    case "ScalesASixthApart":
      return "scales-a-sixth-apart";
    case "ScaleInSixths":
      return "scale-in-sixths";
    case "ChromaticScaleASixthApart":
      return "chromatic-scale-a-sixth-apart";
    case "WholeToneScale":
      return "whole-tone-scale";
    case "ArpeggioSecondInversion":
      return "arpeggio-second-inversion";
  }
}

/** The kind's name as a heading, in the plural. */
export function name(kind: Kind): string {
  switch (kind) {
    case "ScaleOneHand":
      return "Scales, one hand";
    case "ContraryMotionScale":
      return "Contrary-motion scales";
    case "ArpeggioOneHand":
      return "Arpeggios, one hand";
    case "ScaleHandsTogether":
      return "Scales, hands together";
    case "ChromaticScale":
      return "Chromatic scales";
    case "ChromaticContraryMotionScale":
      return "Chromatic contrary-motion scales";
    case "ArpeggioHandsTogether":
      return "Arpeggios, hands together";
    case "HarmonicMinorScale":
      return "Harmonic minor scales";
    case "ChromaticScaleHandsTogether":
      return "Chromatic scales, hands together";
    case "DiminishedSeventh":
      return "Diminished sevenths";
    case "DominantSeventh":
      return "Dominant sevenths";
    case "MelodicMinorScale":
      return "Melodic minor scales";
    case "ScalesAThirdApart":
      return "Scales a third apart";
    case "ScaleInThirds":
      return "Scales in thirds, one hand";
    case "ArpeggioFirstInversion":
      return "Arpeggios in first inversion";
    case "ScalesASixthApart":
      return "Scales a sixth apart";
    case "ScaleInSixths":
      return "Scales in sixths, one hand";
    case "ChromaticScaleASixthApart":
      return "Chromatic scales a sixth apart";
    case "WholeToneScale":
      return "Whole-tone scales";
    case "ArpeggioSecondInversion":
      return "Arpeggios in second inversion";
  }
}
