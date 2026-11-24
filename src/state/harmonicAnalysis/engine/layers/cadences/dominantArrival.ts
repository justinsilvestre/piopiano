/**
 * Where a half cadence's dominant arrives. A half cadence's goal is the moment its dominant arrives, reached by a harmonic progression:
 * where dominant harmony arrives and is then prolonged, an HC is better heard at the dominant's first arrival, with the bars that prolong it
 * heard as postcadential, and a V that only continues the dominant has no progression into it (Caplin, *Cadence*, p. 47).
 */

import { numeralsBefore } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  covers,
  isLive,
  isOfferedBehind,
  restsOnChordBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  dependentsOf,
  meeting,
} from "#state/harmonicAnalysis/engine/revision.ts";
import { isPreDominant } from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyId } from "#state/harmonicAnalysis/patterns/key.ts";
import { isDominantOfKey } from "#state/harmonicAnalysis/patterns/numeral.ts";

/**
 * Whether a half cadence's V continues a dominant already sounding, with no other harmony between, so that it is not a new arrival:
 * - every reading of the chord just before it in its key is dominant harmony, V, V⁷ or vii°, between which moving is not a change of function
 *   (Kostka, Payne & Almén, p. 102);
 * - or a dominant pedal of its key, begun at an earlier chord on its root, runs on beneath it, the chords above the pedal embellishing that chord
 *   (p. 210; Burstein & Straus, p. 286);
 * - or the chord just before it embellishes the chords around it, and the chord before that is on its root.
 *
 * A pre-dominant leads to the dominant (Caplin, p. 23, n. 72), so a V just after one, on any reading, is reached by a progression and has arrived anew.
 * The chords before V are those the chord layer weighs: a chord offered behind another is a second hearing of the leader's notes
 * that the chord layer never prefers (see `chordsBehind.ts`), so it neither makes V a continuation nor a new arrival.
 */
export function hasDominantArrivedBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): boolean {
  const goal = hypotheses.get(cadence.restsOn.at(-1) ?? "");
  if (goal?.kind !== "Numeral") return false;
  const goalChord = hypotheses.get(goal.chordId);
  if (goalChord?.kind !== "Chord") return false;
  const before = numeralsBefore(hypotheses, goal).filter(
    (each) => !restsOnChordBehind(hypotheses, each),
  );
  if (before.some((each) => isPreDominant(each.numeral))) return false;
  return (
    (before.length > 0 &&
      before.every((each) => isDominantOfKey(each.numeral))) ||
    isOverDominantPedal(hypotheses, goal, goalChord) ||
    isEmbellishedFromItsRoot(hypotheses, goalChord)
  );
}

function isOverDominantPedal(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  goal: NumeralHypothesis,
  goalChord: ChordHypothesis,
): boolean {
  const root = pitchClassOf(goalChord.chord.root);
  return meeting(hypotheses, ["Pedal"], goalChord.start, goalChord.start).some(
    (each) =>
      each.kind === "Pedal" &&
      covers(each, goalChord.start) &&
      each.start < goalChord.start &&
      each.pitchClass === root &&
      keyId(each.key) === keyId(goal.key),
  );
}

function isEmbellishedFromItsRoot(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  goalChord: ChordHypothesis,
): boolean {
  const root = pitchClassOf(goalChord.chord.root);
  return dependentsOf(hypotheses, goalChord.id).some((id) => {
    const each = hypotheses.get(id);
    if (each?.kind !== "EmbellishingChord" || !isLive(each)) return false;
    const [before, middle, after] = each.restsOn.map((ground) =>
      hypotheses.get(ground),
    );
    return (
      after?.id === goalChord.id &&
      each.end === goalChord.start &&
      before?.kind === "Chord" &&
      !isOfferedBehind(before) &&
      middle !== undefined &&
      !isOfferedBehind(middle) &&
      pitchClassOf(before.chord.root) === root
    );
  });
}
