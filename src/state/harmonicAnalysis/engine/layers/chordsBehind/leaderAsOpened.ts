/**
 * A leader heard from an earlier event than it was opened at, over a stretch where no other chord was heard (see `copiesOverGaps.ts`), as it was heard from where it was opened.
 * The rules that offer chords behind it are asked about it there as well, since the notes they read about it then are still heard,
 * so that a chord they offered before it was heard from the earlier event goes on being offered.
 */
import type { ChordHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type Heard,
  noteOf,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { TOLERANCE } from "#state/harmonicAnalysis/engine/ranking/ranking.ts";

/** The leader from the event it was opened at, with the bass and members heard from there, where it is now heard from an earlier event. */
export function leaderAsOpened(
  heard: Heard,
  leader: ChordHypothesis,
): ChordHypothesis | undefined {
  const { openedAt, ...rest } = leader;
  if (openedAt === undefined || openedAt <= leader.start) return undefined;
  const onset = heard.events[openedAt]?.onset ?? Number.POSITIVE_INFINITY;
  const before = leader.basses.filter((each) => each.from <= openedAt).at(-1);
  const after = leader.basses.filter((each) => each.from > openedAt);
  return {
    ...rest,
    start: openedAt,
    basses:
      before === undefined ? after : [{ ...before, from: openedAt }, ...after],
    memberIds: leader.memberIds.filter((id) => {
      const note = noteOf(heard, id);
      return (
        note !== undefined &&
        (note.eventIndex >= openedAt || note.end > onset + TOLERANCE)
      );
    }),
  };
}
