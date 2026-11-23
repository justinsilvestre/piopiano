/** How a chord offered behind another stands after the latest event: its span, notes, and bass follow its leader's, and so does its standing (see `chordsBehind.ts`). */
import {
  bassesUnder,
  withBassesUnder,
} from "#state/harmonicAnalysis/engine/bassUnder.ts";
import { dependenceConditions } from "#state/harmonicAnalysis/engine/dependence.ts";
import type {
  BassUnder,
  ChordHypothesis,
  Reason,
  Status,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { HALVING_SHORTFALLS } from "#state/harmonicAnalysis/engine/likelihood.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  chordFit,
  spelledMembers,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/** What a chord offered behind another stands on: its leader, if still known, where its rule says it stops holding, and how far the leader falls behind the best path. */
export type BehindStanding = Readonly<{
  leader: ChordHypothesis | undefined;
  end: number | undefined;
  /** The notes it holds, where its rule names them rather than taking its leader's. */
  memberIds?: readonly number[];
  shortfall: number | undefined;
  /** Whether the same chord from the same start is now a chord of its own. */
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
  const { leader } = standing;
  const end = earlierEnd(leader?.end, standing.end);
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
    bassesOver(heard, companion, leader, end),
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

/**
 * The bass the joint path holds over the chord's span, as it names the chord offered behind it:
 * the bass it was first offered over before its leader begins, where it begins before its leader, then the bass under the leader.
 */
function bassesOver(
  heard: Heard,
  companion: ChordHypothesis,
  leader: ChordHypothesis,
  end: number | undefined,
): readonly BassUnder[] {
  const before =
    companion.start < leader.start
      ? companion.basses.filter((each) => each.from < leader.start)
      : [];
  const stretches = fromStart(
    [...before, ...leader.basses].filter(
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
  stretches: readonly BassUnder[],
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
