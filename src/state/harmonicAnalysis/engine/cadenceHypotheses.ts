/**
 * Cadences. An authentic cadence opens where a tonic triad's span begins as the span of a V or vii° in the same key ends,
 * and a half cadence wherever V is heard. Each lasts as long as its goal chord, and closes when the numerals it rests on no longer allow it.
 */
import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  authenticCadence,
  cadenceConditions,
  cadenceFit,
  halfCadence,
  imperfectAuthenticCadence,
  isAuthenticArrival,
  isHalfCadenceGoal,
  isPerfect,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { isSeventhChord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { keyId, keyName } from "#state/harmonicAnalysis/patterns/key.ts";

/** Every cadence the numerals give now, and every earlier one they no longer give, closed. */
export function derivedCadences(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly CadenceHypothesis[] {
  const all = [...hypotheses.values()];
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && each.status !== "Closed" ? [each] : [],
  );
  const chordOf = (numeral: NumeralHypothesis) =>
    chordHypothesisOf(hypotheses, numeral.chordId);
  const found = new Map<string, CadenceHypothesis>();
  for (const goal of numerals) {
    const goalChord = chordOf(goal);
    if (isHalfCadenceGoal(goalChord.chord, goal.numeral)) {
      const half = cadenceOf(goal, "Half", [goal.id]);
      found.set(half.id, half);
    }
    if (isSeventhChord(goalChord.chord)) continue;
    const approaches = numerals.filter(
      (approach) =>
        keyId(approach.key) === keyId(goal.key) &&
        isAuthenticArrival(approach.numeral, goal.numeral) &&
        chordOf(approach).end === goalChord.start,
    );
    if (approaches.length === 0) continue;
    const highest = soundingAt(heard, goalChord.start)[0]?.pitchClass;
    const perfect = approaches.some((approach) =>
      isPerfect(
        chordOf(approach).bassMember,
        goalChord.bassMember,
        highest,
        goal.key,
      ),
    );
    const authentic = cadenceOf(goal, "Authentic", [
      ...approaches.map((each) => each.id),
      goal.id,
    ]);
    found.set(authentic.id, {
      ...authentic,
      label: `${perfect ? "Perfect" : "Imperfect"} authentic cadence in ${keyName(goal.key)}`,
      pattern: perfect ? perfectAuthenticCadence : imperfectAuthenticCadence,
    });
  }
  const lost = all.flatMap((each) =>
    each.kind === "Cadence" && !found.has(each.id) && each.status !== "Closed"
      ? [{ ...each, status: "Closed" as const }]
      : [],
  );
  return [...found.values(), ...lost];
}

function chordHypothesisOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  id: string,
): ChordHypothesis {
  const found = hypotheses.get(id);
  if (found?.kind !== "Chord") throw new Error(`No chord hypothesis ${id}`);
  return found;
}

function cadenceOf(
  goal: NumeralHypothesis,
  cadence: "Authentic" | "Half",
  restsOn: readonly string[],
): CadenceHypothesis {
  const key = keyName(goal.key);
  const isAuthentic = cadence === "Authentic";
  const reasons: readonly Reason[] = [
    {
      condition: isAuthentic
        ? cadenceConditions.authenticChords
        : cadenceConditions.halfChord,
      isMet: true,
      noteIds: [],
      via: goal.id,
    },
    { condition: cadenceConditions.phraseGoal, isMet: false, noteIds: [] },
  ];
  return {
    kind: "Cadence",
    id: `cadence:${goal.id}:${cadence}`,
    layer: "Cadence",
    label: isAuthentic
      ? `Authentic cadence in ${key}`
      : `Half cadence in ${key}`,
    claim: isAuthentic
      ? `The phrase closes on the tonic of ${key}, reached from its dominant.`
      : `The phrase comes to rest on the dominant of ${key}.`,
    pattern: isAuthentic ? authenticCadence : halfCadence,
    start: goal.start,
    end: goal.end,
    status: goal.status,
    support: cadenceFit(cadence),
    restsOn,
    reasons,
    cadence,
    key: goal.key,
  };
}
