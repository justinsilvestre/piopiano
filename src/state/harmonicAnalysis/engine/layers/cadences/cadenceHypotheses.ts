/**
 * Cadences. An authentic cadence opens where a tonic triad's span begins as the span of a V or vii° in the same key ends,
 * and an evaded cadence where that tonic has its third in the bass after V in root position. A half cadence opens wherever V is heard,
 * and a Phrygian one where iv⁶ comes before it in minor. Plagal and deceptive cadences open where I follows IV, and vi follows V, both in root position.
 * A progression is a cadence only as the goal of a longer passage, usually at least a few measures (Kostka, Payne & Almén, p. 147),
 * so none opens before the passage is as long as the shortest phrase the analysis assumes, or in a key first heard at its goal.
 * Nor does one open on a goal chord heard without its root: such notes may be heard as the root-position triad they form instead
 * (Kostka, Payne & Almén, p. 121), so they cannot by themselves bring a passage to rest on that chord.
 * A chord heard above a pedal is not in root position (see `isAbovePedal`), so it leads to no perfect authentic, evaded or deceptive cadence.
 * An authentic cadence in minor may arrive on the tonic made major by a Picardy third (see `isPicardyThird`).
 * Nor does one open on a six-four chord,
 * which does not stand in for a chord in root position or first inversion (p. 133): a cadential six-four belongs to the dominant it delays (p. 135).
 * Each is heard on the beat on which its goal chord arrives, and closes when the numerals it rests on no longer allow it.
 * A half cadence is a phrase ending on V (Kostka, p. 147); Burstein & Straus ask for a root-position V triad (p. 112)
 * and find V better suited than V⁷ to be a half cadence's resting point (p. 170).
 * It opens where V arrives with one of Caplin's cues for a half cadence (see `halfCadenceCues.ts`), and is heard from there.
 * Failing them, it opens once the melody has come to rest over the V, on a note at least a beat long and no shorter than the one before,
 * and is heard from that note. That condition is a choice of the analysis, by analogy with Temperley's gap rule for phrase boundaries
 * in a melody (*The Cognition of Basic Musical Structures*, p. 68).
 * Which phrase a cadence ends is the phrases' to say (see `cadenceStanding.ts`), and a cadence found again keeps the label they gave it.
 */

import { numeralsOverChordsMeeting } from "#state/harmonicAnalysis/engine/collections/placeLookup.ts";
import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
  NumeralHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { cadenceSopranoOf } from "#state/harmonicAnalysis/engine/layers/cadences/cadenceSoprano.ts";
import {
  cadenceLabels,
  phraseLabelOf,
} from "#state/harmonicAnalysis/engine/layers/cadences/cadenceStanding.ts";
import {
  type HalfCadenceGoal,
  isHalfCadenceCued,
} from "#state/harmonicAnalysis/engine/layers/cadences/halfCadenceCues.ts";
import { bassNoteOf } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { isLongEnoughForPhrase } from "#state/harmonicAnalysis/engine/layers/phrases/phraseLength.ts";
import {
  type Heard,
  noteOf,
  topAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import {
  anchorsNear,
  changedRanges,
  noLongerGiven,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  near,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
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
  isPicardyThird,
  isPlagalArrival,
  isTonicOnTop,
  leadingToneImperfectAuthenticCadence,
  perfectAuthenticCadence,
  phrygianCadence,
  plagalCadence,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import {
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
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
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) => each.kind === "Numeral" || each.kind === "Chord",
    heard.eventIndex,
  );
  const numerals = near(hypotheses, ["Numeral"], ranges.merged, 1).flatMap(
    (each) => (each.kind === "Numeral" && isLive(each) ? [each] : []),
  );
  const chordOf = (numeral: NumeralHypothesis) =>
    chordHypothesisOf(hypotheses, numeral.chordId);
  // The chord before a cadence's goal may have settled, so it is looked up by place.
  const endingAt = (key: Key, event: number) =>
    numeralsOverChordsMeeting(hypotheses, event, event).filter(
      (each) =>
        keyId(each.key) === keyId(key) &&
        each.end === event &&
        chordOf(each).end === event,
    );
  const isNear = anchorsNear(numerals, changes, ranges);
  const found = new Map<string, CadenceHypothesis>();
  const add = (
    goal: NumeralHypothesis,
    kind: CadenceKind,
    approaches: readonly NumeralHypothesis[],
    start = goal.start,
  ) => {
    if (approaches.length === 0) return;
    const goalEnd = chordOf(goal).end;
    const cadence = cadenceOf(heard, goal, kind, { start, goalEnd }, [
      ...approaches.map((each) => each.id),
      goal.id,
    ]);
    found.set(cadence.id, cadence);
  };
  for (const goal of numerals) {
    if (!isNear.has(goal.id)) continue;
    const goalChord = chordOf(goal);
    // The goal arrives where its chord begins, not where the bass moves within the chord.
    if (goal.start > goalChord.start) continue;
    if (goal.bassMember === SIX_FOUR && familyOf(goalChord.chord) === "Triad")
      continue;
    if (!isLongEnoughForPhrase(heard, 0, goalChord.start)) continue;
    if (!isRootHeard(heard, goalChord)) continue;
    // A cadence is the goal of a passage in its key, so the key is heard before the goal arrives.
    if ((hypotheses.get(goal.restsOn[1] ?? "")?.start ?? 0) >= goalChord.start)
      continue;
    const before = endingAt(goal.key, goalChord.start);
    const bassOf = (approach: NumeralHypothesis) =>
      isAbovePedal(heard, chordOf(approach), approach.start, goalChord.start)
        ? NO_MEMBER_IN_BASS
        : approach.bassMember;
    const halfStart = isHalfCadenceGoal(goalChord.chord, goal.numeral)
      ? halfCadenceStart(heard, hypotheses, goal, (event) =>
          endingAt(goal.key, event).map((numeral) => ({
            numeral,
            chord: chordOf(numeral).chord,
            start: chordOf(numeral).start,
          })),
        )
      : undefined;
    if (halfStart !== undefined) {
      add(goal, "Half", [goal], halfStart);
      add(
        goal,
        "Phrygian",
        before.filter((each) =>
          isPhrygianApproach(each.numeral, bassOf(each), goal.key),
        ),
        halfStart,
      );
    }
    add(
      goal,
      "Deceptive",
      before.filter((each) =>
        isDeceptiveArrival(
          each.numeral,
          bassOf(each),
          goal.numeral,
          goal.bassMember,
        ),
      ),
    );
    if (familyOf(goalChord.chord) !== "Triad") continue;
    add(
      goal,
      "Plagal",
      before.filter((each) => isPlagalArrival(each.numeral, goal.numeral)),
    );
    // A major tonic triad in minor reads as V/iv, but at a cadence's goal it is the phrase's final tonic with a Picardy third.
    const goalNumeral = isPicardyThird(goalChord.chord, goal.key)
      ? PICARDY_TONIC
      : goal.numeral;
    const approaches = before.filter((each) =>
      isAuthenticArrival(each.numeral, goalNumeral),
    );
    if (approaches.length === 0) continue;
    add(
      goal,
      "Evaded",
      approaches.filter((each) =>
        isEvasion(each.numeral, bassOf(each), goal.numeral, goal.bassMember),
      ),
    );
    const hasTonicOnTop = isTonicOnTop(
      cadenceSopranoOf(heard, goalChord),
      goal.key,
    );
    const kindOf = (approach: NumeralHypothesis) =>
      isPerfect(
        approach.numeral,
        bassOf(approach),
        goal.bassMember,
        hasTonicOnTop,
      )
        ? perfectAuthenticCadence
        : imperfectKindOf(
            approach.numeral.degree,
            bassOf(approach),
            goal.bassMember,
          );
    const kinds = AUTHENTIC_KINDS.filter((kind) =>
      approaches.some((each) => kindOf(each) === kind),
    );
    kinds.forEach((kind, index) => {
      const place = { start: goal.start, goalEnd: goalChord.end };
      const authentic = cadenceOf(heard, goal, "Authentic", place, [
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
  const earlier = ofKinds(hypotheses, ["Cadence"]).flatMap((each) =>
    each.kind === "Cadence" ? [each] : [],
  );
  const lost = earlier.filter(
    (each) =>
      isNear.has(each.restsOn.at(-1) ?? "") &&
      !found.has(each.id) &&
      each.status !== "Closed",
  );
  return [
    ...[...found.values()].map((each) => standingAsBefore(hypotheses, each)),
    ...lost.map((each) => ({
      ...each,
      status: "Closed" as const,
      reasons: [noLongerGiven],
    })),
  ];
}

/** The tonic, as a cadence's goal with a Picardy third is heard (see `isPicardyThird`). */
const PICARDY_TONIC = { kind: "Diatonic", degree: 1, text: "I" } as const;

/** The chord member in the bass of a six-four chord: its fifth. */
const SIX_FOUR = 2;

/**
 * The cadence as found now, with the label the phrases gave it before: while it was live, or, if it fell, while no likely phrase ended with it.
 * One that comes back after falling while a phrase ended with it is labelled again once the phrases are ranked.
 */
function standingAsBefore(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  cadence: CadenceHypothesis,
): CadenceHypothesis {
  const known = hypotheses.get(cadence.id);
  const label = known && phraseLabelOf(known);
  const isKept =
    known !== undefined &&
    label !== undefined &&
    (isLive(known) || label.condition === cadenceLabels.unended);
  return isKept
    ? { ...cadence, fit: known.fit, reasons: [...cadence.reasons, label] }
    : cadence;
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
    label: (key: string) => `Plagal cadence in ${key}`,
    claim: (key: string) =>
      `The phrase closes on the tonic of ${key}, reached from its subdominant.`,
    pattern: plagalCadence,
  },
  Deceptive: {
    condition: cadenceConditions.deceptiveChords,
    label: (key: string) => `Deceptive cadence in ${key}`,
    claim: (key: string) =>
      `The dominant of ${key} moves to the submediant where its tonic was expected.`,
    pattern: deceptiveCadence,
  },
  Phrygian: {
    condition: cadenceConditions.phrygianChords,
    label: (key: string) => `Phrygian half cadence in ${key}`,
    claim: (key: string) =>
      `The phrase comes to rest on the dominant of ${key}, reached from iv⁶.`,
    pattern: phrygianCadence,
  },
  Authentic: {
    condition: cadenceConditions.authenticChords,
    label: (key: string) => `Authentic cadence in ${key}`,
    claim: (key: string) =>
      `The phrase closes on the tonic of ${key}, reached from its dominant.`,
    pattern: authenticCadence,
  },
  Half: {
    condition: cadenceConditions.halfChord,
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

/** The event at which the beat that begins at the given event is over, or the goal chord's end if that comes sooner; undefined until it is heard. */
function arrivalEnd(
  heard: Heard,
  start: number,
  goalEnd: number | undefined,
): number | undefined {
  const arrival = heard.events[start];
  if (arrival === undefined) return goalEnd;
  const beat = beatLengthOf(arrival.timeSignature);
  const after = heard.events.find(
    (each) => each.index > start && each.onset >= arrival.onset + beat,
  )?.index;
  if (after === undefined) return goalEnd;
  return goalEnd === undefined ? after : Math.min(after, goalEnd);
}

/**
 * Where V is heard as a half cadence's goal, if it is: where it arrives, if it meets one of Caplin's cues as it arrives
 * or was heard so before, since what comes later does not change how V arrived; otherwise where the melody comes to rest over it.
 */
function halfCadenceStart(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  goal: NumeralHypothesis,
  endingAt: HalfCadenceGoal["endingAt"],
): number | undefined {
  const known = hypotheses.get(`cadence:${goal.id}:Half`);
  if (
    known !== undefined &&
    (isLive(known) || phraseLabelOf(known)?.condition === cadenceLabels.unended)
  )
    return known.start;
  const isCued = isHalfCadenceCued(heard, hypotheses, {
    goal,
    arrival: chordHypothesisOf(hypotheses, goal.chordId).start,
    endingAt,
  });
  return isCued ? goal.start : restStartWithin(heard, goal.start, goal.end);
}

/**
 * The event at which the melody comes to rest within the span: where the top voice strikes a note that lasts at least a beat
 * before its next note, and no less than the note before it did. Undefined while no such note has been heard to last that long.
 * The beat and the comparison with the note before are choices of the analysis.
 */
function restStartWithin(
  heard: Heard,
  from: number,
  to: number | undefined,
): number | undefined {
  const struck = heard.events.flatMap((event) => {
    const top = topAt(heard, event.index);
    return top !== undefined && top.eventIndex === event.index ? [top] : [];
  });
  const limit =
    to === undefined ? heard.time : (heard.events[to]?.onset ?? heard.time);
  return struck.find((note, index) => {
    if (note.eventIndex < from || note.onset >= limit) return false;
    const beat = beatLengthOf(
      heard.events[note.eventIndex]?.timeSignature ?? { beats: 4, beatType: 4 },
    );
    const before = struck[index - 1];
    const lasted = Math.min(struck[index + 1]?.onset ?? heard.time, limit);
    return (
      lasted - note.onset >= beat &&
      (before === undefined || lasted - note.onset >= note.onset - before.onset)
    );
  })?.eventIndex;
}

/** In place of a chord member in the bass, for a chord heard above a pedal (see `isAbovePedal`). */
const NO_MEMBER_IN_BASS = -1;

/**
 * Whether the chord sounds above a bass outside it, both where it begins to lead to the goal and as it reaches the goal:
 * a pedal, held or struck again. Most pedals are sustained, but pedals struck again are common too (Kostka, Payne & Almén, p. 210).
 * Where the chord hears no bass of its own, as over a held or restruck bass outside it, the bass is the note sounding lowest.
 * The pedal alters how the chord's inversion is heard (p. 210), and an analysis replaces the bass of the chords above it with the pedal's root,
 * giving them no inversion (Caplin, *Cadence*, glossary p. 586).
 * So the chord is not heard in root position, as a perfect authentic cadence needs its V to be (Kostka, Payne & Almén, p. 145; Caplin, p. 30).
 */
function isAbovePedal(
  heard: Heard,
  chord: ChordHypothesis,
  from: number,
  goalStart: number,
): boolean {
  const members = pitchClassesOf(chord.chord);
  const isOutsideAt = (event: number) => {
    const note = bassNoteOf(heard, chord, event);
    return note !== undefined && !members.includes(note.pitchClass);
  };
  return isOutsideAt(from) && isOutsideAt(goalStart - 1);
}

/** Whether the chord's root is among the notes it has been heard from. */
function isRootHeard(heard: Heard, chord: ChordHypothesis): boolean {
  const root = pitchClassesOf(chord.chord)[0];
  return chord.memberIds.some((id) => noteOf(heard, id)?.pitchClass === root);
}

/**
 * A cadence to the goal numeral, heard from `start` for a beat at most, and no longer than the numeral.
 * The phrase it closes ends with the whole goal chord, which may go on over another bass after the numeral, so `goalEnd` is where that chord ends.
 */
function cadenceOf(
  heard: Heard,
  goal: NumeralHypothesis,
  cadence: CadenceKind,
  { start, goalEnd }: Readonly<{ start: number; goalEnd: number | undefined }>,
  restsOn: readonly string[],
): CadenceHypothesis {
  const end = arrivalEnd(heard, start, goal.end);
  const key = keyName(goal.key);
  const words = WORDS[cadence];
  const reasons: readonly Reason[] = [
    { condition: words.condition, isMet: true, noteIds: [], via: goal.id },
    ...("goal" in words
      ? [{ condition: words.goal, isMet: false, isPending: true, noteIds: [] }]
      : []),
  ];
  return {
    kind: "Cadence",
    id: `cadence:${goal.id}:${cadence}`,
    layer: "Cadence",
    label: words.label(key),
    claim: words.claim(key),
    pattern: words.pattern,
    start,
    end,
    status: !isLive(goal) ? goal.status : end === undefined ? "Open" : "Ended",
    fit: cadenceFit(cadence),
    restsOn,
    reasons,
    cadence,
    key: goal.key,
    goalStart: goal.start,
    goalEnd,
  };
}
