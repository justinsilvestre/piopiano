/**
 * The nine scales levels, 0 (Initial) to 8, which follow the ABRSM grades' scale and arpeggio requirements.
 */
import { range } from "#core/basics.ts";

export const highest = 8;

/** Every level, from Initial up. */
export const all: readonly number[] = range(0, highest);

/** The level's name: "Initial" for 0, then "Level 1" to "Level 8". */
export function name(level: number): string {
  if (level === 0) return "Initial";
  return `Level ${level}`;
}

/** A one-line description of what the level asks for, shown when the user chooses a level. */
export function description(level: number): string {
  switch (level) {
    case 0:
      return "C major and D minor with one hand at a time, and a short scale in contrary motion.";
    case 1:
      return "Two-octave scales in four new keys, and a first scale with hands together.";
    case 2:
      return "Four more keys, scales with hands together in two octaves, and a first chromatic scale.";
    case 3:
      return "Harmonic minor scales, arpeggios with hands together, and a chromatic scale in contrary motion.";
    case 4:
      return "Keys with up to six sharps or four flats, and a chromatic scale with hands together.";
    case 5:
      return "Scales and arpeggios with hands together in every key, and a first diminished seventh.";
    case 6:
      return "Four octaves with hands together, melodic minor scales, and dominant and diminished sevenths.";
    case 7:
      return "Scales a third apart, a scale in thirds, and arpeggios in first inversion.";
    default:
      return "Scales a sixth apart, scales in sixths, whole-tone scales, and arpeggios in second inversion.";
  }
}
