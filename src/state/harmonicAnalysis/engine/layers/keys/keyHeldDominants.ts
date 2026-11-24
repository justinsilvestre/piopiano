/**
 * A dominant held over its root keeps the key it is the dominant of.
 * After a half cadence, a section often goes on with a sustained dominant harmony in its main key (Burstein and Straus, Concise Introduction to Tonal Harmony, pp. 492–493),
 * and a half cadence ends on V, a chord of the key it closes in (Kostka, Payne and Almén, Tonal Harmony, 8th ed., p. 147).
 * A pedal is most often the tonic or the dominant, and the chords above it embellish the harmony it holds, which sounds at both its ends
 * (Kostka, Payne and Almén, p. 210; Burstein and Straus, p. 286).
 * Temperley's key profiles alone score a lone dominant triad higher for the key whose tonic triad it is.
 * His own example is a measure that taken alone suggests G major but in context outlines V of C (The Cognition of Basic Musical Structures, p. 188),
 * and he finds that putting his model's errors on dominant harmony right would need knowledge of harmony (pp. 196–197).
 */
import { KEY_COUNT } from "#state/harmonicAnalysis/engine/layers/keys/keyProfiles.ts";

/** The dominant seventh chord above its root, in semitones: a major–minor seventh chord in major and minor keys alike (Kostka, Payne and Almén, pp. 62, 65). */
const DOMINANT_SEVENTH = [0, 4, 7, 10];

/** The segment's notes as the rule reads them: the pitch classes sounding in it, as a 12-bit mask, and the pitch class of its lowest note, if any. */
export type SegmentSound = Readonly<{
  pitchClasses: number;
  bassPitchClass: number | undefined;
}>;

/**
 * What a labelling earns at the segment, beyond the segment's score, for staying in each key from the segment before, by key index,
 * or undefined where no key earns anything.
 * Where the segment holds a key's dominant over its root, staying in that key earns enough that the key scores no less there than the major key on its fifth degree,
 * whose tonic triad the dominant triad is: the held dominant counts for its key as fully as for that one, and no more.
 * A segment sounds a key's dominant over its root when its lowest note is the key's fifth degree and every pitch class in it belongs to the key's dominant seventh chord.
 * The dominant is held when the segment before sounds it over the same root as well, so that it is sustained across the two,
 * as the dominant harmony a section goes on with is, and as the chord a pedal embellishes sounds at both its ends (Burstein and Straus, pp. 286, 493).
 * Both keys on the tonic a fifth below the bass qualify, the major and the minor.
 */
export function heldDominantCreditsOf(
  sound: SegmentSound,
  soundBefore: SegmentSound | undefined,
  scores: Float64Array,
): Float64Array | undefined {
  const { pitchClasses, bassPitchClass: root } = sound;
  if (
    root === undefined ||
    soundBefore?.bassPitchClass !== root ||
    !isWithinDominantSeventh(pitchClasses, root) ||
    !isWithinDominantSeventh(soundBefore.pitchClasses, root)
  )
    return undefined;
  return heldDominantCreditsOn(root, scores);
}

/**
 * The credits for staying in each key whose dominant is held over the root, by key index, or undefined where no key earns anything:
 * enough that the key scores no less at the segment than the major key on the root, and no more.
 */
export function heldDominantCreditsOn(
  root: number,
  scores: Float64Array,
): Float64Array | undefined {
  const tonic = (root + 5) % 12;
  const dominantKey = scores[root] ?? 0;
  const credits = new Float64Array(KEY_COUNT);
  let isAnyCredited = false;
  for (const key of [tonic, tonic + 12]) {
    const credit = dominantKey - (scores[key] ?? 0);
    if (credit <= 0) continue;
    credits[key] = credit;
    isAnyCredited = true;
  }
  return isAnyCredited ? credits : undefined;
}

function isWithinDominantSeventh(pitchClasses: number, root: number): boolean {
  const chord = DOMINANT_SEVENTH.reduce(
    (mask, step) => mask | (1 << ((root + step) % 12)),
    0,
  );
  return pitchClasses !== 0 && (pitchClasses & ~chord) === 0;
}
