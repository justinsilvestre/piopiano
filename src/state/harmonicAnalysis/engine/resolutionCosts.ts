/**
 * What a path through the chord hypotheses pays to pass from one chord straight to the next, by whether the next meets what the first leads a listener to expect.
 * A dominant tends to resolve to its tonic (Burstein & Straus, p. 163), and an applied dominant to the triad it is applied to (Kostka, Payne & Almén, p. 256).
 */

import {
  type ChordHypothesis,
  covers,
  type Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { CHORD_CHANGE } from "#state/harmonicAnalysis/engine/hypothesisCosts.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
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
): (previousId: string) => number {
  return (previousId) => {
    const previous = hypotheses.get(previousId);
    if (previous?.kind !== "Chord") return 0;
    const isResolution = dominantExpectationsOf(
      hypotheses,
      previous,
      chord.start,
    ).some((expectation) => expectation.isMetBy(chord.chord) === true);
    return isResolution ? RESOLUTION : 0;
  };
}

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
