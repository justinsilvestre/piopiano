/**
 * How far a chord heard in a key is from that key's tonic triad, by Lerdahl's chord distance (Lerdahl & Krumhansl 2007, p. 331),
 * with each chord measured against what governs it: an applied chord against the chord it is applied to, and that chord against the tonic.
 */
import { transposed } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { type Chord, chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import { type Key, keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  appliedTarget,
  numeralOf,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  chordDistance,
  tonicTriadOf,
} from "#state/harmonicAnalysis/patterns/stability.ts";

const LEADING_TONE_QUALITIES: readonly Chord["quality"][] = [
  "Diminished",
  "DiminishedSeventh",
  "HalfDiminishedSeventh",
];

/** An applied chord's place in a key: the chord it is applied to, and the key in which that chord is the tonic. */
export type AppliedSpace = Readonly<{ target: Chord; local: Key }>;

/** The chord an applied chord of the key is applied to, with the key of that chord as a tonic. Undefined for any other chord. */
export function appliedSpaceOf(
  chord: Chord,
  key: Key,
): AppliedSpace | undefined {
  if (numeralOf(chord, key, 0)?.kind !== "Applied") return undefined;
  const target = appliedTarget(chord, key);
  return (
    target && {
      target,
      local: {
        tonic: target.root,
        mode: target.quality === "Major" ? "Major" : "Minor",
      },
    }
  );
}

/**
 * The chord the distance is measured for. The key's leading-tone triad and seventh chords are measured as the dominant triad,
 * since they share the leading tone and the fourth degree with V⁷ and moving between them and V is no change of function
 * (Kostka, Payne & Almén, p. 102). Lerdahl and Krumhansl's published distances treat them so: 5 from I to vii°⁶ (2007, p. 340).
 */
export function measuredAs(chord: Chord, key: Key): Chord {
  const numeral = numeralOf(chord, key, 0);
  const isLeadingToneChord =
    numeral?.kind === "Diatonic" &&
    numeral.degree === 7 &&
    LEADING_TONE_QUALITIES.includes(chord.quality);
  return isLeadingToneChord
    ? { root: transposed(key.tonic, 4, 7), quality: "Major" }
    : chord;
}

/**
 * The distance from the key's tonic triad to the chord. An applied chord is as far as the chord it is applied to is from the tonic,
 * and as far again as it is from that chord in the key where that chord is the tonic.
 */
export function distanceFromTonic(chord: Chord, key: Key): number {
  const id = `${chordId(chord)} in ${keyId(key)}`;
  const known = distances.get(id);
  if (known !== undefined) return known;
  const distance = measuredDistance(chord, key);
  distances.set(id, distance);
  return distance;
}

/** The distances worked out so far, since the ranking asks for the same few again at every event. */
const distances = new Map<string, number>();

function measuredDistance(chord: Chord, key: Key): number {
  const tonic = tonicTriadOf(key);
  const applied = appliedSpaceOf(chord, key);
  if (applied === undefined)
    return chordDistance(tonic, { chord: measuredAs(chord, key), key });
  const { target, local } = applied;
  return (
    chordDistance(tonic, { chord: target, key }) +
    chordDistance(tonicTriadOf(local), {
      chord: measuredAs(chord, local),
      key: local,
    })
  );
}
