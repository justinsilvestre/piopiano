/**
 * Temperley's harmonic variance rule: prefer roots close on the line of fifths to the roots heard just before (HPR 3, 2001, p. 152).
 * He measures a root's distance from a centre of gravity of all earlier roots, weighted by their length and more by recent ones, and weights the cost
 * by the length of the chord (p. 157). The ranking finds its paths one chord after another, so here the centre is the root of the chord just before,
 * the most recent of them. Keeping a centre of all earlier roots would need the path tables to hold one entry for each place the centre might lie,
 * as Temperley's own search does (p. 158).
 * The rule weighs only a chord with a member not yet heard. Where every member sounds, the notes name the root,
 * and each of Temperley's cases of the rule at work is a chord heard in part: G and B, C and E, A and C♯, and the harmonies a melody implies
 * (pp. 151–52, 159, 213).
 * On those same links, a root a fifth below the root before is credited: root motion down a fifth is the most basic progression in tonal harmony,
 * in a sequence or not (Kostka, Payne & Almén, p. 98).
 */
import type {
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { keysCoveringFinder } from "#state/harmonicAnalysis/engine/layers/keys/keysCovering.ts";
import type { Heard } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import {
  fifthsOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { isInScale } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Spelling } from "#state/score/notation.ts";

/**
 * What each fifth between two roots costs the second chord for each beat it lasts.
 * Temperley gives no value (p. 157), so it is set between two cases, by the compatibility costs of `hypothesisCosts.ts` alone.
 * After a B-major chord, G and B heard together are better heard as E than as G (pp. 151–52): E lies three fifths nearer B than G does,
 * and G costs 0.5 less a beat, so a fifth must cost more than a sixth a beat. And F and A after a G-major chord
 * must still be heard as F major, not as D minor without its root, since a triad almost never leaves out its root (Kostka, Payne & Almén, p. 121):
 * D lies one fifth nearer G, and F costs 0.5 less a beat, so a fifth must cost less than 0.5 a beat. A quarter lies between the two.
 */
const PER_FIFTH_PER_BEAT = 0.25;

/**
 * How many fifths of variance a root a fifth below the root before is spared. Its size is a choice: the source gives none.
 * A circle of fifths keeps its character with its chords inverted, and a diatonic one passes through the scale's diminished fifth (Kostka, Payne & Almén, p. 97),
 * so the fall is told from the roots alone, and a diminished fifth counts where both roots lie in the scale of a key heard where the chord begins.
 */
const FIFTH_BELOW_CREDIT = 1;

/** The steps along the line of fifths from a root to the root a perfect fifth, or a diminished fifth, below it. */
const PERFECT_FIFTH_BELOW = -1;
const DIMINISHED_FIFTH_BELOW = 6;

/** The shortest a chord counts for, in beats, so that a chord just begun has a say before its length is known, as for notes in `hypothesisCosts.ts`. */
const SHORTEST = 0.25;

/** What a path pays, on taking a chord up straight after the chord hypothesis with the given id, for the distance between their roots. */
export function varianceCostsAmong(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (chord: ChordHypothesis) => (previousId: string) => number {
  const keysAt = keysCoveringFinder(hypotheses);
  return (chord) => {
    const beats = beatsOf(heard, chord);
    const root = fifthsOf(chord.chord.root);
    const isInKeyAtStart = (before: Spelling) =>
      keysAt(chord.start).some(
        ({ key }) =>
          isInScale(key, pitchClassOf(before)) &&
          isInScale(key, pitchClassOf(chord.chord.root)),
      );
    return (previousId) => {
      const previous = hypotheses.get(previousId);
      if (previous?.kind !== "Chord" || chord.fit === 1) return 0;
      const step = root - fifthsOf(previous.chord.root);
      const isFifthBelow =
        step === PERFECT_FIFTH_BELOW ||
        (step === DIMINISHED_FIFTH_BELOW &&
          isInKeyAtStart(previous.chord.root));
      const fifths = Math.abs(step) - (isFifthBelow ? FIFTH_BELOW_CREDIT : 0);
      return fifths * PER_FIFTH_PER_BEAT * beats;
    };
  };
}

/** How long the chord has lasted so far, in beats of the meter where it begins. */
function beatsOf(heard: Heard, chord: ChordHypothesis): number {
  const start = heard.events[chord.start];
  if (start === undefined) return SHORTEST;
  const end =
    chord.end === undefined
      ? heard.time
      : (heard.events[chord.end]?.onset ?? heard.time);
  return Math.max(
    SHORTEST,
    (end - start.onset) / beatLengthOf(start.timeSignature),
  );
}
