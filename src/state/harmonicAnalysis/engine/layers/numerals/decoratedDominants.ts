/**
 * Dominants heard from a cadential six-four on. A root-position V is often embellished by the notes a sixth and a fourth above its bass,
 * which are accented embellishing tones that resolve down by step to its fifth and third (Burstein & Straus, p. 224).
 * Those notes are the key's third and tonic, so the sonority they make with the bass is the tonic triad in second inversion,
 * heard here as part of the V it delays.
 */

import type {
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  nextInLine,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { pitchClassesOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import { isRootPositionDominant } from "#state/harmonicAnalysis/patterns/embellishingChord.ts";
import { tonicTriadOf } from "#state/harmonicAnalysis/patterns/stability.ts";

/** A dominant that begins with a six-four over its bass, and the event at which the later of the sixth and fourth resolved, if both have. */
export type DecoratedDominant = Readonly<{
  dominant: NumeralHypothesis;
  resolvedAt: number | undefined;
}>;

/**
 * Finds whether a numeral reads V or V⁷ in root position that begins with the key's tonic and third sounding above its bass,
 * and whether both have moved down by step to the chord's third and fifth within the numeral's span.
 * It gives nothing where either is left in any other way, or where the numeral ends before both resolve.
 */
export function decoratedDominantReader(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (numeral: NumeralHypothesis) => DecoratedDominant | undefined {
  return (dominant) => {
    const chord = hypotheses.get(dominant.chordId);
    if (
      chord?.kind !== "Chord" ||
      !isRootPositionDominant(
        chord.chord,
        dominant.numeral,
        dominant.bassMember,
      )
    )
      return undefined;
    const [tonic, third] = pitchClassesOf(tonicTriadOf(dominant.key).chord);
    const [, chordThird, chordFifth] = pitchClassesOf(chord.chord);
    const sounding = soundingAt(heard, dominant.start);
    const fourth = resolutionOf(heard, dominant, sounding, [tonic, chordThird]);
    const sixth = resolutionOf(heard, dominant, sounding, [third, chordFifth]);
    if (fourth === undefined || sixth === undefined) return undefined;
    if (fourth === "Pending" || sixth === "Pending")
      return dominant.end === undefined
        ? { dominant, resolvedAt: undefined }
        : undefined;
    return { dominant, resolvedAt: Math.max(fourth, sixth) };
  };
}

/**
 * Of the notes on one pitch class sounding as the dominant begins, the earliest event at which the next note in one's line stepped down
 * to the chord's member given within the dominant's span, "Pending" if no next note has been heard after one of them yet,
 * or undefined if none sounds or each was left otherwise.
 */
function resolutionOf(
  heard: Heard,
  dominant: NumeralHypothesis,
  sounding: readonly ObservedNote[],
  [pitchClass, target]: readonly [number | undefined, number | undefined],
): number | "Pending" | undefined {
  let isPending = false;
  let earliest: number | undefined;
  for (const note of sounding) {
    if (note.pitchClass !== pitchClass) continue;
    const after = nextInLine(heard, note);
    if (after === undefined) {
      isPending = true;
      continue;
    }
    const fall = note.midi - after.midi;
    if (
      after.pitchClass === target &&
      (fall === 1 || fall === 2) &&
      (dominant.end === undefined || after.eventIndex < dominant.end)
    )
      earliest = Math.min(earliest ?? after.eventIndex, after.eventIndex);
  }
  return earliest ?? (isPending ? "Pending" : undefined);
}
