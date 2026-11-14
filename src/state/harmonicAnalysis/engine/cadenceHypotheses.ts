/**
 * Cadences. An authentic cadence opens where a tonic triad's span begins as the span of a V or vii° in the same key ends,
 * and an evaded cadence where that tonic has its third in the bass after V in root position. A half cadence opens wherever V is heard.
 * Each lasts as long as its goal chord, and closes when the numerals it rests on no longer allow it.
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
  type CadenceKind,
  cadenceConditions,
  cadenceFit,
  evadedCadence,
  halfCadence,
  imperfectAuthenticCadence,
  isAuthenticArrival,
  isEvasion,
  isHalfCadenceGoal,
  isPerfect,
  perfectAuthenticCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { isSeventhChord } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";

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
  const endingAt = new Map<string, NumeralHypothesis[]>();
  for (const numeral of numerals) {
    const end = chordOf(numeral).end;
    if (end === undefined) continue;
    const place = placeOf(numeral.key, end);
    endingAt.set(place, [...(endingAt.get(place) ?? []), numeral]);
  }
  const found = new Map<string, CadenceHypothesis>();
  for (const goal of numerals) {
    const goalChord = chordOf(goal);
    if (isHalfCadenceGoal(goalChord.chord, goal.numeral)) {
      const half = cadenceOf(goal, "Half", [goal.id]);
      found.set(half.id, half);
    }
    if (isSeventhChord(goalChord.chord)) continue;
    const approaches = (
      endingAt.get(placeOf(goal.key, goalChord.start)) ?? []
    ).filter((approach) => isAuthenticArrival(approach.numeral, goal.numeral));
    if (approaches.length === 0) continue;
    const evaders = approaches.filter((approach) =>
      isEvasion(
        approach.numeral,
        chordOf(approach).bassMember,
        goal.numeral,
        goalChord.bassMember,
      ),
    );
    if (evaders.length > 0) {
      const evaded = cadenceOf(goal, "Evaded", [
        ...evaders.map((each) => each.id),
        goal.id,
      ]);
      found.set(evaded.id, evaded);
    }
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

/** A key and an event, as one key for looking up the numerals of that key whose chords end at that event. */
function placeOf(key: Key, eventIndex: number): string {
  return `${keyId(key)}@${eventIndex}`;
}

function chordHypothesisOf(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  id: string,
): ChordHypothesis {
  const found = hypotheses.get(id);
  if (found?.kind !== "Chord") throw new Error(`No chord hypothesis ${id}`);
  return found;
}

const WORDS = {
  Authentic: {
    condition: cadenceConditions.authenticChords,
    goal: cadenceConditions.phraseGoal,
    label: (key: string) => `Authentic cadence in ${key}`,
    claim: (key: string) =>
      `The phrase closes on the tonic of ${key}, reached from its dominant.`,
    pattern: authenticCadence,
  },
  Half: {
    condition: cadenceConditions.halfChord,
    goal: cadenceConditions.phraseGoal,
    label: (key: string) => `Half cadence in ${key}`,
    claim: (key: string) =>
      `The phrase comes to rest on the dominant of ${key}.`,
    pattern: halfCadence,
  },
  Evaded: {
    condition: cadenceConditions.evadedChords,
    goal: cadenceConditions.evadedGoal,
    label: (key: string) => `Evaded cadence in ${key}`,
    claim: (key: string) =>
      `The phrase is about to close on the tonic of ${key}, but the dominant leads to the tonic with its third in the bass, and the music goes on.`,
    pattern: evadedCadence,
  },
} as const;

function cadenceOf(
  goal: NumeralHypothesis,
  cadence: CadenceKind,
  restsOn: readonly string[],
): CadenceHypothesis {
  const key = keyName(goal.key);
  const words = WORDS[cadence];
  const reasons: readonly Reason[] = [
    { condition: words.condition, isMet: true, noteIds: [], via: goal.id },
    { condition: words.goal, isMet: false, noteIds: [] },
  ];
  return {
    kind: "Cadence",
    id: `cadence:${goal.id}:${cadence}`,
    layer: "Cadence",
    label: words.label(key),
    claim: words.claim(key),
    pattern: words.pattern,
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
