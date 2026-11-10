/**
 * The length of a beat as a performer counts it, in whole notes.
 * Compound meters such as 6/8, 9/8, and 12/8 count dotted beats.
 * This must agree with `Score.Measure.beatLength` in the Elm code.
 */
export function countedBeatLength(beats: number, beatType: number): number {
  const isCompound = beats > 3 && beats % 3 === 0;
  return (isCompound ? 3 : 1) / beatType;
}
