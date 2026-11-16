/**
 * What a path through the chord hypotheses pays to pass from one chord straight to the next, by whether the next meets what the first leads a listener to expect.
 * A dominant tends to resolve to its tonic (Burstein & Straus, p. 163), and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256).
 * A six-four chord over a bass note resolves to the root-position dominant on that note, which falls on the weaker beat or part of the beat (Kostka, p. 135).
 */

import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { CHORD_CHANGE } from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import {
  type Chord,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  dominantExpectation,
  type Expectation,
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
  return (previousId) => {
    const previous = hypotheses.get(previousId);
    if (previous?.kind !== "Chord") return 0;
    // The dominant after a cadential six-four is expected, and expected on a weaker beat, so taking it up costs nothing.
    if (resolvesSixFour(previous, chord)) return -entryCost;
    const isResolution = dominantExpectationsOf(
      hypotheses,
      previous,
      chord.start,
    ).some((expectation) => expectation.isMetBy(chord.chord) === true);
    return isResolution ? RESOLUTION : 0;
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
): readonly Expectation<Chord>[] {
  return [...hypotheses.values()].flatMap((each) => {
    if (each.kind !== "Key" || each.start >= dominant.start) return [];
    if (!covers(each, event)) return [];
    return dominantExpectation(dominant.chord, each.key) ?? [];
  });
}
