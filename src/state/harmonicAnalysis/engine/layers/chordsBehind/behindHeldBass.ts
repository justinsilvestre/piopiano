/**
 * A chord the ranking sets aside over a held bass outside it, kept offered behind the chord it prefers there, a chord that holds that bass (see `chordsBehind.ts`).
 * A pedal point begins as a chord tone and becomes a tone outside the harmonies as they change above it, and it may be struck again rather than held.
 * The chords above it are analysed, even though the pedal may also be heard as standing for a harmony of its own (Kostka, Payne & Almén, p. 210).
 * So where a chord heard on its own begins over a bass that goes on from the chord before, held or struck again in the bass with no other note between,
 * where that bass is a member of the chord before and not of the chord set aside, and the chord the ranking prefers there holds it,
 * the chord set aside is offered behind the chord preferred over the span the two share, where the notes heard over that span tell it from the other chords on its root (see `heardAsEither.ts`).
 * Where the notes of V recur over the tonic in the bass at an authentic cadence, they are suspensions and retardations rather than chords above a pedal (p. 211),
 * so no chord is offered that begins within the goal of an authentic cadence heard so far.
 * The chord offered stops holding where the set-aside chord's own span ends, or where the notes above the bass stop being its own, and gives way where the set-aside chord is offered again on its own,
 * and is one chord offered with any other rule that offers it from the same start (see `chordsBehind.ts`).
 */

import type {
  CadenceHypothesis,
  ChordHypothesis,
  Hypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  isOfferedOnItsOwn,
  membersOf,
  notesWithin,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/behindSetAside.ts";
import type {
  BehindRule,
  Offer,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import { isQualityHeard } from "#state/harmonicAnalysis/engine/layers/chordsBehind/heardAsEither.ts";
import {
  chordsMeeting,
  type RivalsOf,
  rivalsFinder,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/setAsideRivals.ts";
import {
  bassAt,
  eventOf,
  type Heard,
  lastEventHeard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { pitchClassOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { isOutranked } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  chordId,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** The rule over the hypotheses as they stand after the chords are ranked at the latest event, settled ones included. */
export function behindHeldBass(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  rivalsOf: RivalsOf = rivalsFinder(hypotheses),
): BehindRule {
  let cadences: readonly CadenceHypothesis[] | undefined;
  const authenticCadences = () => {
    cadences ??= liveAuthenticCadences(hypotheses);
    return cadences;
  };
  return {
    name: "heldBass",
    othersRead: (heard, leader) => [
      ...rivalsOf(heard, leader),
      ...goalsMeeting(authenticCadences(), leader, heard),
    ],
    offerOf: (heard, leader, _key, _before, chordAt) =>
      offersOverHeldBass(heard, leader, {
        rivals: rivalsOf(heard, leader),
        cadences: authenticCadences(),
        chordAt,
      }),
    endOf: (heard, _leader, chord, start) =>
      endOfShortest(hypotheses, heard, chord, start),
  };
}

type Context = Readonly<{
  rivals: readonly ChordHypothesis[];
  cadences: readonly CadenceHypothesis[];
  chordAt: (event: number) => ChordHypothesis | undefined;
}>;

/** The live authentic cadences listed among the hypotheses. */
function liveAuthenticCadences(
  hypotheses: ReadonlyMap<string, Hypothesis>,
): readonly CadenceHypothesis[] {
  return ofKinds(hypotheses, ["Cadence"]).filter(
    (each): each is CadenceHypothesis =>
      each.kind === "Cadence" && each.cadence === "Authentic" && isLive(each),
  );
}

/** The cadences given whose goal sounds within the leader's span heard so far. */
function goalsMeeting(
  cadences: readonly CadenceHypothesis[],
  leader: ChordHypothesis,
  heard: Heard,
): readonly CadenceHypothesis[] {
  const last =
    leader.end === undefined ? lastEventHeard(heard) : leader.end - 1;
  return cadences.filter(
    (each) =>
      each.goalStart <= last &&
      (each.goalEnd === undefined || leader.start < each.goalEnd),
  );
}

/**
 * The set-aside chords that begin within the leader's span over a held bass the leader holds, one for each chord, the earliest first.
 * Of the readings of one chord, only the earliest and shortest is weighed, so that the notes heard are its own rather than those of the chord after.
 */
function offersOverHeldBass(
  heard: Heard,
  leader: ChordHypothesis,
  context: Context,
): readonly Offer[] {
  const chords = context.rivals;
  const offers = new Map<string, Offer>();
  const weighed = new Set<string>();
  for (const each of shortestFirst(chords.filter(isOutranked))) {
    const start = Math.max(each.start, leader.start);
    const end = earlierEnd(each.end, leader.end);
    const id = chordId(each.chord);
    if ((end !== undefined && end <= start) || weighed.has(id)) continue;
    weighed.add(id);
    if (
      pitchClassOf(each.chord.root) === pitchClassOf(leader.chord.root) ||
      isOfferedOnItsOwn(chords, each.chord, start) ||
      !isOverHeldBass(heard, { chord: each.chord, leader, start }, context) ||
      isWithinAuthenticGoal(context.cadences, start)
    )
      continue;
    const members = membersOf(each.chord, notesWithin(heard, start, end));
    if (
      !isQualityHeard(
        each.chord,
        new Set(members.map((note) => note.pitchClass)),
      )
    )
      continue;
    offers.set(id, {
      chord: each.chord,
      ...(start === leader.start ? {} : { start }),
      reason: {
        condition:
          "This chord was heard above a bass held on from the chord before, a note outside this chord, and the chord preferred here holds that bass.",
        isMet: true,
        noteIds: members.map((note) => note.id),
      },
    });
  }
  return [...offers.values()];
}

/**
 * Whether the bass where the chord begins goes on from the event before, held or struck again on the same pitch class,
 * as a member of the chord the best path takes there, and is a member of the leader but not of the chord.
 */
function isOverHeldBass(
  heard: Heard,
  {
    chord,
    leader,
    start,
  }: Readonly<{ chord: Chord; leader: ChordHypothesis; start: number }>,
  { chordAt }: Context,
): boolean {
  const bass = bassAt(heard, start);
  const before = chordAt(start - 1);
  return (
    bass !== undefined &&
    before !== undefined &&
    bassAt(heard, start - 1)?.pitchClass === bass.pitchClass &&
    pitchClassesOf(before.chord).includes(bass.pitchClass) &&
    pitchClassesOf(leader.chord).includes(bass.pitchClass) &&
    !pitchClassesOf(chord).includes(bass.pitchClass)
  );
}

/** Whether one of the live authentic cadences given has its goal sounding at the event. */
function isWithinAuthenticGoal(
  cadences: readonly CadenceHypothesis[],
  event: number,
): boolean {
  return cadences.some(
    (each) =>
      each.goalStart <= event &&
      (each.goalEnd === undefined || event < each.goalEnd),
  );
}

/** The chords from the earliest start, and of those from one start, the shortest first, where a span not yet ended is longest. */
function shortestFirst(
  chords: readonly ChordHypothesis[],
): readonly ChordHypothesis[] {
  return [...chords].sort(
    (one, other) =>
      one.start - other.start ||
      (one.end ?? Number.POSITIVE_INFINITY) -
        (other.end ?? Number.POSITIVE_INFINITY),
  );
}

/**
 * Where the chord offered stops holding: where the shortest set-aside chord sounding at its start ends, if it has;
 * at once where that chord is offered again on its own, or is no longer set aside.
 * The shortest is the one whose notes the rule heard, rather than a longer reading of the same chord that takes in the chord after.
 * A longer reading from the same start is taken instead where it holds only the chord above the same bass,
 * since the chords above a pedal go on as long as their own notes do, struck again or held (Kostka, Payne & Almén, p. 210).
 */
function endOfShortest(
  hypotheses: ReadonlyMap<string, Hypothesis>,
  heard: Heard,
  chord: Chord,
  start: number,
): number | undefined {
  const chords = chordsMeeting(hypotheses, start, start);
  const setAsides = shortestFirst(
    chords.filter(
      (each) =>
        isOutranked(each) &&
        chordId(each.chord) === chordId(chord) &&
        (each.end === undefined || start < each.end),
    ),
  );
  const [setAside] = setAsides;
  if (isOfferedOnItsOwn(chords, chord, start) || setAside === undefined)
    return start;
  const ends = setAsides.flatMap((each) =>
    each.start === setAside.start &&
    each.end !== undefined &&
    isAboveHeldBass(heard, chord, start, each.end)
      ? [each.end]
      : [],
  );
  return ends.length === 0 ? setAside.end : Math.max(...ends);
}

/** Whether every event from the start to the end keeps the bass of the start, and strikes only members of the chord above it, or that bass again in the bass. */
function isAboveHeldBass(
  heard: Heard,
  chord: Chord,
  start: number,
  end: number,
): boolean {
  const bass = bassAt(heard, start)?.pitchClass;
  const members = pitchClassesOf(chord);
  for (let event = start; event < end; event++) {
    const inBass = bassAt(heard, event);
    if (bass === undefined || inBass?.pitchClass !== bass) return false;
    for (const id of eventOf(heard, event)?.struckIds ?? []) {
      const note = noteOf(heard, id);
      if (
        note !== undefined &&
        !members.includes(note.pitchClass) &&
        note.id !== inBass.id
      )
        return false;
    }
  }
  return true;
}

function earlierEnd(
  first: number | undefined,
  second: number | undefined,
): number | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : Math.min(first, second);
}
