/**
 * How the notes of one event bear on a chord hypothesis: it absorbs its members, tolerates notes that can decorate it as embellishing tones,
 * and is contradicted by any other note, which ends its span there.
 * A decoration that the next note in its line fails to complete ends the span before the decoration, even after the span has ended.
 */

import {
  approachOver,
  isLeftWell,
  type Pending,
} from "#state/harmonicAnalysis/engine/decoration.ts";
import type {
  ChordHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  nextInLine,
  noteOf,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  chordConditions,
  chordFit,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

export type Judgement = Readonly<{
  hypothesis: ChordHypothesis;
  /** The notes struck at the event that the chord tolerates as possible decorations. */
  tolerated: readonly Pending[];
}>;

export function judgeEvent(
  heard: Heard,
  hypothesis: ChordHypothesis,
  eventIndex: number,
): Judgement {
  if (!isLive(hypothesis)) return { hypothesis, tolerated: [] };
  const members = pitchClassesOf(hypothesis.chord);
  const isMember = (note: ObservedNote) => members.includes(note.pitchClass);
  const leaving = (pending: Pending) => {
    const note = noteOf(heard, pending.noteId);
    const after = note === undefined ? undefined : nextInLine(heard, note);
    return after?.eventIndex === eventIndex ? after : undefined;
  };
  const failed = hypothesis.pending.filter((pending) => {
    const after = leaving(pending);
    return after !== undefined && !isLeftWell(pending, after, isMember(after));
  });
  let pending = hypothesis.pending.filter((each) => !leaving(each));
  let memberIds = hypothesis.memberIds;
  let end = Math.min(
    hypothesis.end ?? Number.POSITIVE_INFINITY,
    ...failed.map((each) => each.eventIndex),
  );
  const reasons: Reason[] = failed.map((each) => ({
    condition: chordConditions.decorated,
    isMet: false,
    noteIds: [each.noteId],
  }));
  const tolerated: Pending[] = [];
  if (end > eventIndex)
    for (const note of struckAt(heard, eventIndex)) {
      if (isMember(note)) {
        memberIds = [...memberIds, note.id];
        continue;
      }
      const approach = approachOver(
        heard,
        note,
        members,
        [...hypothesis.pending, ...pending],
        eventIndex === hypothesis.start,
      );
      if (approach !== undefined) {
        pending = [...pending, approach];
        tolerated.push(approach);
        continue;
      }
      end = eventIndex;
      reasons.push({
        condition: chordConditions.decorated,
        isMet: false,
        noteIds: [note.id],
      });
      break;
    }
  const ending = Number.isFinite(end) ? end : undefined;
  const kept =
    ending === undefined
      ? memberIds
      : memberIds.filter((id) => (noteOf(heard, id)?.eventIndex ?? 0) < ending);
  const support = fitOf(heard, hypothesis, kept);
  if (support > hypothesis.support)
    reasons.push({
      condition: chordConditions.member,
      isMet: true,
      noteIds: kept.filter((id) => !hypothesis.memberIds.includes(id)),
    });
  return {
    hypothesis: {
      ...hypothesis,
      end: ending,
      status:
        ending === undefined
          ? "Open"
          : ending <= hypothesis.start
            ? "Closed"
            : "Ended",
      memberIds: kept,
      pending:
        ending === undefined
          ? pending
          : pending.filter((each) => each.eventIndex < ending),
      support,
      reasons:
        reasons.length > 0 || ending !== hypothesis.end
          ? reasons
          : hypothesis.reasons,
    },
    tolerated: ending === undefined ? tolerated : [],
  };
}

/** The chord read as ending at the given event, with what it heard before then: the rival of a hypothesis that goes on. */
export function boundedAt(
  heard: Heard,
  hypothesis: ChordHypothesis,
  end: number,
): ChordHypothesis {
  const memberIds = hypothesis.memberIds.filter(
    (id) => (noteOf(heard, id)?.eventIndex ?? 0) < end,
  );
  return {
    ...hypothesis,
    id: hypothesis.id.replace(
      /^chord:\d+:/,
      `chord:${hypothesis.start}-${end}:`,
    ),
    end,
    status: "Ended",
    memberIds,
    pending: hypothesis.pending.filter((each) => each.eventIndex < end),
    support: fitOf(heard, hypothesis, memberIds),
    reasons: [
      { condition: chordConditions.member, isMet: true, noteIds: memberIds },
    ],
  };
}

export function struckAt(
  heard: Heard,
  eventIndex: number,
): readonly ObservedNote[] {
  return (heard.events[eventIndex]?.struckIds ?? []).flatMap(
    (id) => noteOf(heard, id) ?? [],
  );
}

function fitOf(
  heard: Heard,
  hypothesis: ChordHypothesis,
  memberIds: readonly number[],
): number {
  const pitchClasses = new Set(
    memberIds.flatMap((id) => noteOf(heard, id)?.pitchClass ?? []),
  );
  return chordFit(hypothesis.chord, pitchClasses);
}
