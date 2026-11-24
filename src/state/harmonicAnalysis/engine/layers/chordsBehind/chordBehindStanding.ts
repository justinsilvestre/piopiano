/** How a chord offered behind another stands after the latest event: its span, notes, and bass follow its leader's, and so does its standing (see `chordsBehind.ts`). */

import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  BassUnder,
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  bassesUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";
import {
  chordFit,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** A chord the ranking prefers after the leader ends, which the chord offered goes on behind from the event given. */
export type NextLeader = Readonly<{
  hypothesis: ChordHypothesis;
  from: number;
}>;

/**
 * What a chord offered behind another stands on: its leader, if still known, the chords it goes on behind once its leader ends,
 * where it stops holding, and how far it falls behind the best path before the halving it is offered at.
 */
export type BehindStanding = Readonly<{
  leader: ChordHypothesis | undefined;
  next: readonly NextLeader[];
  end: number | undefined;
  /** The notes it holds, where its rule names them rather than taking its leader's. */
  memberIds?: readonly number[];
  shortfall: number | undefined;
  /** Whether the same chord from the same start is now a live chord of its own that lasts as long. */
  hasOwnReading: boolean;
  margin: number;
}>;

export const behindFindings = {
  ended: "It no longer holds beside the chord it is offered behind.",
  outranked:
    "The chord it is offered behind falls too far behind the likeliest chords for it to be offered too.",
} as const;

/** The chord offered behind its leader, brought up to date with the leader and the notes heard. */
export function withBehindStanding(
  heard: Heard,
  companion: ChordHypothesis,
  standing: BehindStanding,
): ChordHypothesis {
  const { leader, next, end } = standing;
  if (
    leader === undefined ||
    leader.status === "Closed" ||
    standing.hasOwnReading ||
    (end !== undefined && end <= companion.start)
  )
    return withStatus(companion, "Closed", behindFindings.ended);
  const memberIds = (
    standing.memberIds ?? [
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
  const followed = withBassesUnder(
    heard,
    {
      ...companion,
      end,
      memberIds,
      fit: chordFit(companion.chord, heardPitchClasses),
    },
    bassesOver(heard, companion, { leader, next, end }),
  );
  if (leader.status === "Unlikely")
    return withStatus(followed, "Unlikely", dependenceConditions.Unlikely);
  if (
    standing.shortfall !== undefined &&
    standing.shortfall + HALVING_SHORTFALLS.Chord > standing.margin + TOLERANCE
  )
    return withStatus(followed, "Unlikely", behindFindings.outranked);
  return withStatus(followed, end === undefined ? "Open" : "Ended");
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
  {
    leader,
    next,
    end,
  }: Readonly<{
    leader: ChordHypothesis;
    next: readonly NextLeader[];
    end: number | undefined;
  }>,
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

/** The chord with the status given, keeping the condition its rule offered it on, and the finding behind the status, if any. */
function withStatus(
  companion: ChordHypothesis,
  status: Status,
  finding?: string,
): ChordHypothesis {
  const offeredOn = companion.reasons.slice(0, 1);
  const reasons: readonly Reason[] =
    finding === undefined
      ? offeredOn
      : [
          ...offeredOn,
          { condition: finding, isMet: false, isFinding: true, noteIds: [] },
        ];
  return { ...companion, status, reasons };
}
