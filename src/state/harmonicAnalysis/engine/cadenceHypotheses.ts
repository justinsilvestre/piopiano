/**
 * Cadences. An authentic cadence opens where a tonic triad's span begins as the span of a V or vii° in the same key ends,
 * and an evaded cadence where that tonic has its third in the bass after V in root position. A half cadence opens wherever V is heard,
 * and a Phrygian one where iv⁶ comes before it in minor. Plagal and deceptive cadences open where I follows IV, and vi follows V in root position.
 * Each lasts as long as its goal chord, and closes when the numerals it rests on no longer allow it.
 */

import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  anchorsNear,
  changedRanges,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  authenticCadence,
  type CadenceKind,
  cadenceConditions,
  cadenceFit,
  deceptiveCadence,
  evadedCadence,
  halfCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  isAuthenticArrival,
  isDeceptiveArrival,
  isEvasion,
  isHalfCadenceGoal,
  isPerfect,
  isPhrygianApproach,
  isPlagalArrival,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
  phrygianCadence,
  plagalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { familyOf } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  type Key,
  keyId,
  keyName,
} from "#state/harmonicAnalysis/patterns/key.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";

/** Every cadence the numerals give now, and every earlier one they no longer give, closed. */
export function derivedCadences(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly CadenceHypothesis[] {
  const all = ofKinds(hypotheses, ["Cadence", "Chord", "Numeral"]);
  const numerals = all.flatMap((each) =>
    each.kind === "Numeral" && isLive(each) ? [each] : [],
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
  const near = anchorsNear(
    numerals,
    changes,
    changedRanges(
      changes,
      hypotheses,
      (each) => each.kind === "Numeral" || each.kind === "Chord",
      heard.eventIndex,
    ),
  );
  const found = new Map<string, CadenceHypothesis>();
  const add = (
    goal: NumeralHypothesis,
    kind: CadenceKind,
    approaches: readonly NumeralHypothesis[],
  ) => {
    if (approaches.length === 0) return;
    const cadence = cadenceOf(goal, kind, [
      ...approaches.map((each) => each.id),
      goal.id,
    ]);
    found.set(cadence.id, cadence);
  };
  for (const goal of numerals) {
    if (!near.has(goal.id)) continue;
    const goalChord = chordOf(goal);
    const before = endingAt.get(placeOf(goal.key, goalChord.start)) ?? [];
    const bassOf = (approach: NumeralHypothesis) =>
      chordOf(approach).bassMember;
    if (isHalfCadenceGoal(goalChord.chord, goal.numeral)) {
      add(goal, "Half", [goal]);
      add(
        goal,
        "Phrygian",
        before.filter((each) =>
          isPhrygianApproach(each.numeral, bassOf(each), goal.key),
        ),
      );
    }
    add(
      goal,
      "Deceptive",
      before.filter((each) =>
        isDeceptiveArrival(each.numeral, bassOf(each), goal.numeral),
      ),
    );
    if (familyOf(goalChord.chord) !== "Triad") continue;
    add(
      goal,
      "Plagal",
      before.filter((each) => isPlagalArrival(each.numeral, goal.numeral)),
    );
    const approaches = before.filter((each) =>
      isAuthenticArrival(each.numeral, goal.numeral),
    );
    if (approaches.length === 0) continue;
    add(
      goal,
      "Evaded",
      approaches.filter((each) =>
        isEvasion(
          each.numeral,
          bassOf(each),
          goal.numeral,
          goalChord.bassMember,
        ),
      ),
    );
    const highest = soundingAt(heard, goalChord.start)[0]?.pitchClass;
    const kindOf = (approach: NumeralHypothesis) =>
      isPerfect(bassOf(approach), goalChord.bassMember, highest, goal.key)
        ? perfectAuthenticCadence
        : imperfectKindOf(
            approach.numeral.degree,
            bassOf(approach),
            goalChord.bassMember,
          );
    const kinds = AUTHENTIC_KINDS.filter((kind) =>
      approaches.some((each) => kindOf(each) === kind),
    );
    kinds.forEach((kind, index) => {
      const authentic = cadenceOf(goal, "Authentic", [
        ...approaches
          .filter((each) => kindOf(each) === kind)
          .map((each) => each.id),
        goal.id,
      ]);
      const id = index === 0 ? authentic.id : `${authentic.id}:${kind.id}`;
      found.set(id, {
        ...authentic,
        id,
        label: `${kind.name} in ${keyName(goal.key)}`,
        pattern: kind,
      });
    });
  }
  return rebuiltFrom(
    found,
    all.flatMap((each) => (each.kind === "Cadence" ? [each] : [])),
    (each) => each.restsOn.at(-1),
    near,
  );
}

/** The kinds of authentic cadence, from the most final, so that the most final kind the approaches allow keeps the cadence's plain id. */
const AUTHENTIC_KINDS = [
  perfectAuthenticCadence,
  imperfectAuthenticCadence,
  invertedImperfectAuthenticCadence,
  leadingToneImperfectAuthenticCadence,
];

/** Kostka's kind of imperfect authentic cadence: from vii° it is a leading-tone one, and with either chord inverted an inverted one. */
function imperfectKindOf(
  approachDegree: number,
  approachBassMember: number,
  goalBassMember: number,
): Pattern {
  if (approachDegree === 7) return leadingToneImperfectAuthenticCadence;
  return approachBassMember !== 0 || goalBassMember !== 0
    ? invertedImperfectAuthenticCadence
    : imperfectAuthenticCadence;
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
  Plagal: {
    condition: cadenceConditions.plagalChords,
    goal: cadenceConditions.phraseGoal,
    label: (key: string) => `Plagal cadence in ${key}`,
    claim: (key: string) =>
      `The phrase closes on the tonic of ${key}, reached from its subdominant.`,
    pattern: plagalCadence,
  },
  Deceptive: {
    condition: cadenceConditions.deceptiveChords,
    goal: cadenceConditions.phraseGoal,
    label: (key: string) => `Deceptive cadence in ${key}`,
    claim: (key: string) =>
      `The dominant of ${key} moves to the submediant where its tonic was expected.`,
    pattern: deceptiveCadence,
  },
  Phrygian: {
    condition: cadenceConditions.phrygianChords,
    goal: cadenceConditions.phraseGoal,
    label: (key: string) => `Phrygian half cadence in ${key}`,
    claim: (key: string) =>
      `The phrase comes to rest on the dominant of ${key}, reached from iv⁶.`,
    pattern: phrygianCadence,
  },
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
    { condition: words.goal, isMet: false, isPending: true, noteIds: [] },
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
    fit: cadenceFit(cadence),
    restsOn,
    reasons,
    cadence,
    key: goal.key,
  };
}
