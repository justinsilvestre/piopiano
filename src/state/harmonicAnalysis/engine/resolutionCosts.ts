/**
 * What a path through the chord hypotheses pays to pass from one chord straight to the next, by whether the next meets what the first leads a listener to expect.
 * A dominant tends to resolve to its tonic (Burstein & Straus, p. 163), and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256).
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
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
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
  const expectationsByStart = new Map<
    number,
    (previous: ChordHypothesis) => readonly Tendency<Chord>[]
  >();
  const keysAt = keysCoveringFinder(hypotheses);
  const expectationsAt = (start: number) => {
    const known = expectationsByStart.get(start);
    if (known !== undefined) return known;
    // Every link into a chord asks about the keys that cover where it begins.
    const keys = keysAt(start);
    const byPrevious = new Map<string, readonly Tendency<Chord>[]>();
    const found = (previous: ChordHypothesis) => {
      const expectations =
        byPrevious.get(previous.id) ??
        dominantExpectationsAmong(keys, previous);
      byPrevious.set(previous.id, expectations);
      return expectations;
    };
    expectationsByStart.set(start, found);
    return found;
  };
  return (chord, entryCost) => {
    const expectationsAfter = expectationsAt(chord.start);
    const known = new Map<string, number>();
    return (previousId) => {
      const cost =
        known.get(previousId) ??
        linkCost(
          hypotheses.get(previousId),
          chord,
          entryCost,
          expectationsAfter,
        );
      known.set(previousId, cost);
      return cost;
    };
  };
}

function linkCost(
  previous: Hypothesis | undefined,
  chord: ChordHypothesis,
  entryCost: number,
  expectationsAfter: (previous: ChordHypothesis) => readonly Tendency<Chord>[],
): number {
  if (previous?.kind !== "Chord") return 0;
  // The dominant after a cadential six-four is expected, and expected on a weaker beat, so taking it up costs nothing.
  if (resolvesSixFour(previous, chord)) return -entryCost;
  const isResolution = expectationsAfter(previous).some(
    (expectation) => expectation.isMetBy(chord.chord) === true,
  );
  return isResolution ? RESOLUTION : 0;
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
 * Only keys already heard as the chord begins count: a key that the chord, or the one after it, first suggested is no ground for the expectation.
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
