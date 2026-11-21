/**
 * Choices the analysis makes where the textbooks leave room, each named so that it can later become a switch the user sets.
 */

export type Assumptions = Readonly<{
  /**
   * Whether a note reached by leap can decorate a chord only where the chord begins, as an accented appoggiatura.
   * Burstein's incomplete neighbor sets no such limit, and Kostka finds appoggiaturas accented only as a very general rule.
   * With the limit, a leap after the chord has arrived, in the bass above all, ends the chord there rather than waiting for the next note.
   */
  leapsDecorateOnlyWhereChordsBegin: boolean;
  /**
   * Whether the lowest note struck where a chord begins must be one of its members.
   * An inversion is named by the chord member in the bass, so a chord over a struck bass outside it has no position to name.
   * A bass held over from before may lie outside the chord, as a pedal point does.
   */
  isBassAChordMember: boolean;
  /**
   * How long a note stays in an outer voice, the bass or the melody, while its line rests, in measures from when it was struck.
   * Kostka finds the real bass by its metric placement, duration, and register, without saying how long a rest it outlasts.
   * In two of Caplin's examples a bass that has stopped sounding stays in the imagination while the upper parts go on with its harmony,
   * for two bars in one and three in the other (Cadence, pp. 246, 249); no source gives a length, so one measure is a choice.
   * Without a limit, a bass struck once would stay the bass through any stretch the right hand plays alone.
   */
  measuresAnOuterVoiceIsHeardThroughRests: number;
  /**
   * The fewest measures a phrase spans. Both books define a phrase by its cadence alone; Kostka adds that a part of a phrase
   * too short to be relatively independent is a subphrase, without saying how short, and Burstein's phrases are typically four or eight measures.
   * Without a limit every V would end a phrase as a half cadence.
   */
  fewestMeasuresInAPhrase: number;
  /**
   * How many times as long as another a phrase may be and still be heard in a pair or group with it.
   * Burstein finds the two phrases of a pair typically the same length, one of them, usually the second, longer where it is expanded,
   * and Kostka finds cadences often coming every four measures. Without a limit, phrases of any lengths would be grouped in every combination.
   */
  longestPhraseRatioInAGroup: number;
}>;

export const assumptions: Assumptions = {
  leapsDecorateOnlyWhereChordsBegin: true,
  isBassAChordMember: true,
  measuresAnOuterVoiceIsHeardThroughRests: 1,
  fewestMeasuresInAPhrase: 2,
  longestPhraseRatioInAGroup: 1.5,
};
