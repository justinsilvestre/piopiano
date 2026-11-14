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
}>;

export const assumptions: Assumptions = {
  leapsDecorateOnlyWhereChordsBegin: true,
  isBassAChordMember: true,
};
