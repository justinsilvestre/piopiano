/**
 * Where a chord offered behind another holds, and the notes and the bass it holds there, worked out once at each event and set on the chord itself.
 * Each still follows its leader, the chord it is offered behind (see `chordsBehind.ts`).
 */
import type { Segment } from "#state/harmonicAnalysis/analysis.ts";
import {
  type BassUnder,
  type ChordHypothesis,
  isLive,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassesUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import type { BehindRule } from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  nameOf,
  pitchClassOf,
} from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import type { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import {
  type Chord,
  chordFit,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** A chord the ranking prefers after the leader ends, which the chord offered goes on behind from the event given. */
export type NextLeader = Readonly<{
  hypothesis: ChordHypothesis;
  from: number;
}>;

/** Where a chord offered behind its leader stops holding, and the chords preferred next that it goes on behind. */
export type CopyEnd = Readonly<{
  end: number | undefined;
  next: readonly NextLeader[];
}>;

/**
 * Finds where a chord offered from the start given stops holding, and the chords the ranking prefers after its leader that it goes on behind.
 * It ends at the earlier of its leader's end and its rule's, unless its rule hears its end on its own:
 * then it goes on past its leader's end behind each chord the best path takes next, up to its rule's end,
 * or until the best path takes no chord, or takes a chord on the root of the chord offered.
 * Such a chord names the harmony the chord offered names, as each of these rules holds where it offers none behind a leader on its own root.
 */
export function endFinder(
  heard: Heard,
  hypotheses: Revision,
  segmentsAt: (event: number) => readonly Segment[],
): (
  leader: ChordHypothesis,
  rule: BehindRule,
  chord: Chord,
  start: number,
) => CopyEnd {
  return (leader, rule, chord, start) => {
    const ruleEnd = rule.endOf(heard, leader, chord, start);
    if (
      !rule.endsOnItsOwn ||
      leader.end === undefined ||
      (ruleEnd !== undefined && ruleEnd <= leader.end)
    )
      return { end: earlierEnd(leader.end, ruleEnd), next: [] };
    const next: NextLeader[] = [];
    let event = leader.end;
    while (
      event <= heard.eventIndex &&
      (ruleEnd === undefined || event < ruleEnd)
    ) {
      const segment = segmentsAt(event)[0];
      const hypothesis = hypotheses.get(segment?.id ?? "");
      if (
        segment === undefined ||
        hypothesis?.kind !== "Chord" ||
        !isLive(hypothesis) ||
        pitchClassOf(hypothesis.chord.root) === pitchClassOf(chord.root)
      )
        return { end: event, next };
      next.push({ hypothesis, from: event });
      event = segment.to;
    }
    return { end: ruleEnd, next };
  };
}

/**
 * The chord offered with its span set on it: its end, the notes it holds up to there, how well they fit it, and the bass beneath it.
 * Its notes are those its rule names, or else its leader's, with those of its own heard before its leader begins and those of the chords preferred next that it goes on behind.
 */
export function withCopySpan(
  heard: Heard,
  companion: ChordHypothesis,
  {
    leader,
    next,
    end,
    memberIds: named,
  }: CopyEnd &
    Readonly<{
      leader: ChordHypothesis;
      memberIds: readonly number[] | undefined;
    }>,
): ChordHypothesis {
  const memberIds = (
    named ?? [
      ...membersBefore(heard, companion, leader),
      ...leader.memberIds,
      ...membersAfter(heard, companion, next),
    ]
  ).filter(
    (id, index, all) =>
      all.indexOf(id) === index &&
      (end === undefined || (noteOf(heard, id)?.eventIndex ?? 0) < end),
  );
  const heardPitchClasses = new Set(
    memberIds.flatMap((id) => noteOf(heard, id)?.pitchClass ?? []),
  );
  return withBassesUnder(
    heard,
    {
      ...companion,
      end,
      memberIds,
      fit: chordFit(companion.chord, heardPitchClasses),
    },
    bassesOver(heard, companion, { leader, next, end }),
  );
}

/**
 * Finds where a chord offered that stands on its own stops holding once its leader no longer stands: at its rule's end,
 * or earlier where the best path takes a chord on its root, which names the harmony the chord offered names.
 */
export function ownEndFinder(
  heard: Heard,
  chordAt: (event: number) => ChordHypothesis | undefined,
): (
  leader: ChordHypothesis,
  rule: BehindRule,
  companion: ChordHypothesis,
) => number | undefined {
  return (leader, rule, { chord, start }) => {
    const ruleEnd = rule.endOf(heard, leader, chord, start);
    const last = Math.min(heard.eventIndex, (ruleEnd ?? Infinity) - 1);
    for (let event = start; event <= last; event++) {
      const preferred = chordAt(event);
      if (
        preferred !== undefined &&
        pitchClassOf(preferred.chord.root) === pitchClassOf(chord.root)
      )
        return event;
    }
    return ruleEnd;
  };
}

/** The chord offered that stands on its own with its own span set on it: its end, the notes it holds up to there, how well they fit it, and the bass the best path holds beneath it. */
export function withOwnSpan(
  heard: Heard,
  companion: ChordHypothesis,
  {
    end,
    memberIds,
    basses,
  }: Readonly<{
    end: number | undefined;
    memberIds: readonly number[];
    basses: readonly Readonly<{ from: number; noteId: number | undefined }>[];
  }>,
): ChordHypothesis {
  const held = memberIds.filter(
    (id) => end === undefined || (noteOf(heard, id)?.eventIndex ?? 0) < end,
  );
  const heardPitchClasses = new Set(
    held.flatMap((id) => noteOf(heard, id)?.pitchClass ?? []),
  );
  return withBassesUnder(
    heard,
    {
      ...companion,
      end,
      memberIds: held,
      fit: chordFit(companion.chord, heardPitchClasses),
    },
    basses.length === 0 ? [] : bassesUnder(heard, companion.chord, basses),
  );
}

function earlierEnd(
  first: number | undefined,
  second: number | undefined,
): number | undefined {
  if (first === undefined) return second;
  return second === undefined ? first : Math.min(first, second);
}

/**
 * The notes heard from where the chord offered begins up to where its leader begins, where it begins before its leader, that are its members:
 * the notes struck there and those held over into its start.
 */
function membersBefore(
  heard: Heard,
  companion: ChordHypothesis,
  leader: ChordHypothesis,
): readonly number[] {
  if (companion.start >= leader.start) return [];
  const onset = heard.events[companion.start]?.onset ?? heard.time;
  const members = spelledMembers(companion.chord).map(nameOf);
  return heard.notes
    .filter(
      (note) =>
        note.eventIndex < leader.start &&
        (note.eventIndex >= companion.start || note.end > onset + TOLERANCE) &&
        members.includes(nameOf(note.spelling)),
    )
    .map((note) => note.id);
}

/** The notes of the chords preferred next, from where the chord offered goes on behind each, that are its members. */
function membersAfter(
  heard: Heard,
  companion: ChordHypothesis,
  next: readonly NextLeader[],
): readonly number[] {
  const members = spelledMembers(companion.chord).map(nameOf);
  return next.flatMap(({ hypothesis, from }) =>
    hypothesis.memberIds.filter((id) => {
      const note = noteOf(heard, id);
      return (
        note !== undefined &&
        note.eventIndex >= from &&
        members.includes(nameOf(note.spelling))
      );
    }),
  );
}

/**
 * The bass the joint path holds over the chord's span, as it names the chord offered behind it:
 * the bass it was first offered over before its leader begins, where it begins before its leader, then the bass under the leader,
 * then the bass under each chord preferred next that it goes on behind.
 */
function bassesOver(
  heard: Heard,
  companion: ChordHypothesis,
  { leader, next, end }: CopyEnd & Readonly<{ leader: ChordHypothesis }>,
): readonly BassUnder[] {
  const before =
    companion.start < leader.start
      ? companion.basses.filter((each) => each.from < leader.start)
      : [];
  const startsBefore = (to: number | undefined) => (each: { from: number }) =>
    to === undefined || each.from < to;
  const under = [
    ...leader.basses.filter(startsBefore(next[0]?.from)),
    ...next.flatMap(({ hypothesis, from }, index) =>
      fromStart(
        hypothesis.basses.filter(startsBefore(next[index + 1]?.from)),
        from,
      ),
    ),
  ];
  const stretches = fromStart(
    [...before, ...under].filter(
      (each) => end === undefined || each.from < end,
    ),
    companion.start,
  );
  return stretches.length === 0
    ? []
    : bassesUnder(heard, companion.chord, stretches);
}

/** The stretches of bass from the start given: the one sounding there begins there, and those before it are left out. */
function fromStart(
  stretches: readonly Readonly<{ from: number; noteId: number | undefined }>[],
  start: number,
): readonly Readonly<{ from: number; noteId: number | undefined }>[] {
  const first = stretches.filter((each) => each.from <= start).length - 1;
  return stretches
    .slice(Math.max(first, 0))
    .map(({ from, noteId }) => ({ from: Math.max(from, start), noteId }));
}
