/**
 * How much each finding counts toward an interpretation's score, in points. An interpretation's score is the sum of the points
 * its findings earn or lose, and one interpretation weighs e times as much as another when it scores `TEMPERATURE` points more
 * (see `engine/support.ts`).
 *
 * The amounts are provisional, set by hand for the first catalog before any piece was analysed,
 * and are kept together here so that they can later be tuned against expert analyses.
 */
export const weights = {
  /** How well a span's chord accounts for its notes. */
  harmony: {
    /** For each note of the span that belongs to the chord. */
    chordTone: 1,
    /** When the span's bass is the chord's root. */
    rootInBass: 0.6,
    /** When every note of the chord is heard in a closed span. */
    completeChord: 0.4,
    /** When a closed span never sounds the chord's third. */
    missingThird: -1.2,
    /** For hearing a seventh chord, so that a triad is preferred unless the seventh is well supported. */
    seventhChord: -0.4,
  },
  /** Notes outside the chord that decorate it. A chord tone always counts for more, so a decoration never explains a note better than the chord would. */
  embellishment: {
    passingTone: 0.6,
    neighborTone: 0.6,
    /** A note approached as a passing tone would be, whose next note in its line has not been heard yet. */
    open: 0.3,
    /** Added for a decoration on a stronger beat than the note it moves to. */
    accented: -0.3,
  },
  /** The key of each span. */
  key: {
    /** For each note outside the key's scale. */
    outOfScale: -0.8,
    /** For the passage's first key, when the score's key signature is that key's. */
    signatureMatch: 1,
    /** For the passage's first key, when the score's key signature is another key's. */
    signatureMismatch: -1,
    /** When a key begins with its tonic chord. */
    tonicOpensKey: 0.5,
  },
  /** Each chord's role in its key. */
  function: {
    /** A chord of the key's scale. */
    diatonicChord: 0.4,
    /** A secondary dominant or leading-tone chord, which borrows notes from outside the key. */
    appliedChord: 0.1,
    /** A chord with no Roman numeral in its key. */
    noNumeral: -0.8,
    /** A dominant followed by the tonic of the same key. */
    dominantToTonic: 0.5,
  },
  /** Cadences, and the phrases they close. */
  cadence: {
    authentic: 1.5,
    /** Added for an authentic cadence that is also perfect. */
    perfectAuthentic: 0.3,
    half: 1.2,
    /** When the highest line falls silent within the cadence's goal chord. */
    pauseInTopLine: 0.8,
    /** When only a lower line falls silent within the cadence's goal chord. */
    pauseInOtherLine: 0.3,
    /** When the phrase the cadence closes is shorter than two measures. */
    shortPhrase: -2,
  },
  /** Costs that make a more complicated interpretation earn its complications. */
  complexity: {
    /** For each harmonic span after the first. */
    newHarmony: -1.5,
    /** Added when a new span begins between the beats. */
    newHarmonyOffBeat: -0.8,
    /** For each change of key. */
    keyChange: -2.5,
    /** For each note outside its chord that no decoration pattern explains. */
    unexplainedNote: -1.2,
  },
} as const;
