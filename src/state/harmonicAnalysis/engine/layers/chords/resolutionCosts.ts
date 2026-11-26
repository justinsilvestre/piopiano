/**
 * What a path through the chord hypotheses pays to pass from one chord straight to the next, by whether the next meets what the first leads a listener to expect.
 * A dominant tends to resolve to its tonic (Burstein & Straus, p. 163), and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256).
 * A leading-tone chord has a dominant function too and resolves to its tonic (Kostka, pp. 102, 242), and an applied one to the triad it is applied to (p. 276).
 * A six-four chord over a bass note resolves to the root-position dominant on that note, which falls on the weaker beat or part of the beat (Kostka, p. 135).
 * An augmented sixth chord leads to V: its lowered sixth degree in the bass falls a half step to the fifth degree while the raised fourth rises to it (Burstein & Straus, p. 410; Kostka, p. 382),
 * and the listener tells it from the dominant seventh chord of the same sound only by that resolution (Kostka, p. 388).
 * Which member each chord has in the bass is the joint path's to say, so that link is priced where chords and the bass are ranked together (`chordBassStages.ts`).
 */

import type {
  ChordHypothesis,
  Hypothesis,
  KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  keysCovering,
  keysCoveringFinder,
} from "#state/harmonicAnalysis/engine/layers/keys/keysCovering.ts";
import {
  modulo,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { CHORD_CHANGE } from "#state/harmonicAnalysis/engine/ranking/hypothesisCosts.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
  type Quality,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Key } from "#state/harmonicAnalysis/patterns/key.ts";
import {
  appliedTarget,
  numeralOf,
} from "#state/harmonicAnalysis/patterns/numeral.ts";
import {
  dominantExpectation,
  type Tendency,
} from "#state/harmonicAnalysis/patterns/tendency.ts";

/**
 * A chord that a dominant resolves to is changed to for nothing:
 * the change was expected, so it costs nothing of what changing chord costs, though a change on a weak beat still costs more.
 * That a resolution saves one whole chord change is a choice, not from the source.
 */
const RESOLUTION = -CHORD_CHANGE;

/** What a path pays on top of the chord's entry cost to take it up straight after the chord hypothesis with the given id. */
export function resolutionCostAfter(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  chord: ChordHypothesis,
  entryCost: number,
): (previousId: string) => number {
  return resolutionCostsAmong(hypotheses)(chord, entryCost);
}

/**
 * What a path pays on top of each chord's entry cost to take it up straight after another chord, for chords ranked together among the hypotheses.
 * Chords that begin at the same event share the keys that cover it and what each chord before them leads a listener to expect there.
 */
export function resolutionCostsAmong(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (
  chord: ChordHypothesis,
  entryCost: number,
) => (previousId: string) => number {
  const resolutionsByStart = new Map<
    number,
    (previous: ChordHypothesis) => (next: Chord) => boolean
  >();
  const keysAt = keysCoveringFinder(hypotheses);
  const resolutionsAt = (start: number) => {
    const known = resolutionsByStart.get(start);
    if (known !== undefined) return known;
    // Every link into a chord asks about the keys that cover where it begins.
    const keys = keysAt(start);
    const byPrevious = new Map<string, (next: Chord) => boolean>();
    const found = (previous: ChordHypothesis) => {
      const resolves =
        byPrevious.get(previous.id) ?? resolutionsAmong(keys, previous);
      byPrevious.set(previous.id, resolves);
      return resolves;
    };
    resolutionsByStart.set(start, found);
    return found;
  };
  return (chord, entryCost) => {
    const resolvesAfter = resolutionsAt(chord.start);
    const known = new Map<string, number>();
    return (previousId) => {
      const cost =
        known.get(previousId) ??
        linkCost(hypotheses.get(previousId), chord, entryCost, resolvesAfter);
      known.set(previousId, cost);
      return cost;
    };
  };
}

function linkCost(
  previous: Hypothesis | undefined,
  chord: ChordHypothesis,
  _entryCost: number,
  resolvesAfter: (previous: ChordHypothesis) => (next: Chord) => boolean,
): number {
  if (previous?.kind !== "Chord") return 0;
  return resolvesAfter(previous)(chord.chord) ? RESOLUTION : 0;
}

/** Whether the next chord resolves the given one in a key given, as a dominant or as a leading-tone chord. */
function resolutionsAmong(
  keys: readonly KeyHypothesis[],
  previous: ChordHypothesis,
): (next: Chord) => boolean {
  const expectations = dominantExpectationsAmong(keys, previous);
  const goals = keys.flatMap((each) =>
    each.start >= previous.start
      ? []
      : (leadingToneGoalOf(previous.chord, each.key) ?? []),
  );
  const fifthDegree = augmentedSixthGoalOf(previous.chord);
  return (next) =>
    expectations.some((expectation) => expectation.isMetBy(next) === true) ||
    goals.includes(pitchClassOf(next.root)) ||
    (fifthDegree !== undefined && isDominantOn(next, fifthDegree));
}

/** The pitch class a half step below the bass of an augmented sixth chord, the fifth degree its augmented sixth resolves to. Undefined for any other chord. */
function augmentedSixthGoalOf(chord: Chord): number | undefined {
  if (familyOf(chord) !== "AugmentedSixth") return undefined;
  return modulo(pitchClassOf(chord.root) - 1, 12);
}

/** Whether the chord is a major triad or a dominant seventh chord on the pitch class given, as V is on the fifth degree. */
function isDominantOn(chord: Chord, root: number): boolean {
  return (
    ["Major", "DominantSeventh"].includes(chord.quality) &&
    pitchClassOf(chord.root) === root
  );
}

const LEADING_TONE_QUALITIES: readonly Quality[] = [
  "Diminished",
  "HalfDiminishedSeventh",
  "DiminishedSeventh",
];

/**
 * The pitch class of the root a leading-tone chord resolves to in the key: the tonic after vii°, viiø⁷, or vii°⁷,
 * or the root of the triad an applied leading-tone chord is applied to. Undefined for any other chord.
 */
function leadingToneGoalOf(chord: Chord, key: Key): number | undefined {
  if (!LEADING_TONE_QUALITIES.includes(chord.quality)) return undefined;
  const numeral = numeralOf(chord, key, 0);
  const goal =
    numeral?.kind === "Diatonic" && numeral.degree === 7
      ? key.tonic
      : numeral?.kind === "Applied"
        ? appliedTarget(chord, key)?.root
        : undefined;
  return goal === undefined ? undefined : pitchClassOf(goal);
}

/**
 * Whether the second chord is a major triad or dominant seventh whose root is the fifth of the first, a major or minor triad:
 * the dominant a six-four over that fifth resolves to, where both stand on it.
 */
export function resolvesSixFour(sixFour: Chord, dominant: Chord): boolean {
  return (
    familyOf(sixFour) === "Triad" &&
    ["Major", "Minor"].includes(sixFour.quality) &&
    ["Major", "DominantSeventh"].includes(dominant.quality) &&
    pitchClassesOf(dominant)[0] === pitchClassesOf(sixFour)[FIFTH]
  );
}

const FIFTH = 2;

/**
 * Whether the second chord is a major or minor triad whose fifth lies a half step below the bass of the first, an augmented sixth chord:
 * the tonic six-four the augmented sixth chord moves to before V, where the path holds that fifth in the bass (Kostka, Payne & Almén, p. 383; Burstein & Straus, p. 414).
 */
export function resolvesAugmentedSixthAsSixFour(
  augmentedSixth: Chord,
  sixFour: Chord,
): boolean {
  const goal = augmentedSixthGoalOf(augmentedSixth);
  return (
    goal !== undefined &&
    ["Major", "Minor"].includes(sixFour.quality) &&
    pitchClassesOf(sixFour)[FIFTH] === goal
  );
}

/**
 * What the chord leads a listener to expect of the chord that follows it at the event, as a dominant in each likely key that covers the event.
 * Only keys that begin before the chord does count: a key that begins with the chord, or after it, is no ground for the expectation.
 */
export function dominantExpectationsOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  dominant: ChordHypothesis,
  event: number,
): readonly Tendency<Chord>[] {
  return dominantExpectationsAmong(keysCovering(hypotheses, event), dominant);
}

/** The expectations of the dominant in each of the keys given, which cover the event asked about, where the key was heard before the dominant began. */
function dominantExpectationsAmong(
  keys: readonly KeyHypothesis[],
  dominant: ChordHypothesis,
): readonly Tendency<Chord>[] {
  return keys.flatMap((each) =>
    each.start >= dominant.start
      ? []
      : (dominantExpectation(dominant.chord, each.key) ?? []),
  );
}
