/**
 * What a path through the chord hypotheses pays to pass from one chord straight to the next, by whether the next meets what the first leads a listener to expect.
 * A dominant tends to resolve to its tonic (Burstein & Straus, p. 163), and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256).
 * A leading-tone chord has a dominant function too and resolves to its tonic (Kostka, pp. 102, 242), and an applied one to the triad it is applied to (p. 276).
 * A six-four chord over a bass note resolves to the root-position dominant on that note, which falls on the weaker beat or part of the beat (Kostka, p. 135).
 */

import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
  type KeyHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { CHORD_CHANGE } from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import { meeting, Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/observations/pitch.ts";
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
  entryCost: number,
  resolvesAfter: (previous: ChordHypothesis) => (next: Chord) => boolean,
): number {
  if (previous?.kind !== "Chord") return 0;
  // The dominant after a cadential six-four is expected, and expected on a weaker beat, so taking it up costs nothing.
  if (resolvesSixFour(previous, chord)) return -entryCost;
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
  return (next) =>
    expectations.some((expectation) => expectation.isMetBy(next) === true) ||
    goals.includes(pitchClassOf(next.root));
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

/** The key hypotheses, settled or not, whose spans cover the event, looked up by place. */
function keysCovering(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  event: number,
): readonly KeyHypothesis[] {
  return meeting(hypotheses, ["Key"], event, event).filter(
    (each): each is KeyHypothesis => each.kind === "Key" && covers(each, event),
  );
}

/**
 * The key hypotheses, settled or not, whose spans cover an event, as `keysCovering` finds them,
 * with the listed keys put in first-set order once for every event asked about.
 */
function keysCoveringFinder(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): (event: number) => readonly KeyHypothesis[] {
  if (!(hypotheses instanceof Revision))
    return (event) => keysCovering(hypotheses, event);
  const listed = hypotheses.inFirstSetOrder(hypotheses.ofKind("Key"));
  return (event) => {
    const isCovering = (each: Hypothesis): each is KeyHypothesis =>
      each.kind === "Key" && covers(each, event);
    return hypotheses.mergedInFirstSetOrder(
      listed.filter(isCovering),
      hypotheses
        .inFirstSetOrder(hypotheses.settledMeeting("Key", event, event))
        .filter(isCovering),
    );
  };
}

/** Whether the second chord is a major triad or dominant seventh in root position on the bass note of the first, a triad in second inversion. */
function resolvesSixFour(
  sixFour: ChordHypothesis,
  dominant: ChordHypothesis,
): boolean {
  const bass = pitchClassesOf(sixFour.chord)[FIFTH];
  return (
    familyOf(sixFour.chord) === "Triad" &&
    ["Major", "Minor"].includes(sixFour.chord.quality) &&
    sixFour.bassMember === FIFTH &&
    dominant.bassMember === 0 &&
    ["Major", "DominantSeventh"].includes(dominant.chord.quality) &&
    pitchClassesOf(dominant.chord)[0] === bass
  );
}

const FIFTH = 2;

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
