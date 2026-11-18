/**
 * How the notes of one event bear on a chord hypothesis: it absorbs its members, tolerates notes that can decorate it as embellishing tones,
 * and is contradicted by any other note, which ends its span there. Each note outside the chord is judged by its own line,
 * so that two voices moving together by step decorate it as one would, except where three or more notes outside it are struck together
 * with none of its members sounding, which are heard as a harmony of their own (Temperley, 2001, p. 160).
 * A decoration that the next note in its line fails to complete ends the span before the decoration, even after the span has ended.
 */

import {
  approachOver,
  type Pending,
  roleLeftAs,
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
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import {
  chordConditions,
  chordFit,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Role } from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** Why a chord's span ends, as findings that name the notes that ended it. A chord that ends this way was not misheard: the music moved on. */
const endings = {
  other: (name: string) =>
    `It ends where the ${name} begins, which is neither one of its notes nor a note that can decorate it.`,
  undecorated: (name: string) =>
    `It ends before the ${name}, which did not go on as a note that decorates it would.`,
  leftBehind: (names: readonly string[]) => {
    const distinct = [...new Set(names)];
    const listed = distinct.map((name) => `the ${name}`).join(" and ");
    return distinct.length === 1
      ? `It ends where ${listed} begins in several voices at once, outside it, with none of its notes sounding.`
      : `It ends where ${listed} begin together, outside it, with none of its notes sounding.`;
  },
} as const;

/** How many notes outside a chord, struck together, tend to be heard as a harmony rather than as its ornaments (Temperley, 2001, p. 160). */
const HARMONY_OF_ORNAMENTS = 3;

function nameOfNote(heard: Heard, id: number): string {
  const note = noteOf(heard, id);
  return note === undefined ? "note" : nameOf(note.spelling);
}

export type Judgement = Readonly<{
  hypothesis: ChordHypothesis;
  /** The notes struck at the event that the chord tolerates as possible decorations. */
  tolerated: readonly Pending[];
  /** The notes the chord tolerated whose line goes on at the event and leaves them as an embellishing tone is left, each with the role that makes them. */
  resolved: readonly Resolved[];
}>;

export type Resolved = Readonly<{ pending: Pending; role: Role }>;

export function judgeEvent(
  heard: Heard,
  hypothesis: ChordHypothesis,
  eventIndex: number,
): Judgement {
  if (!isLive(hypothesis)) return { hypothesis, tolerated: [], resolved: [] };
  const members = pitchClassesOf(hypothesis.chord);
  const isMember = (note: ObservedNote) => members.includes(note.pitchClass);
  const leaving = (pending: Pending) => {
    const note = noteOf(heard, pending.noteId);
    const after = note === undefined ? undefined : nextInLine(heard, note);
    return after?.eventIndex === eventIndex ? after : undefined;
  };
  const roleLeft = (pending: Pending) => {
    const after = leaving(pending);
    return after === undefined
      ? undefined
      : roleLeftAs(pending, after, isMember(after));
  };
  const failed = hypothesis.pending.filter(
    (pending) =>
      leaving(pending) !== undefined && roleLeft(pending) === undefined,
  );
  const resolved = hypothesis.pending.flatMap((pending) => {
    const role = roleLeft(pending);
    return role === undefined ? [] : [{ pending, role }];
  });
  let pending = hypothesis.pending.filter((each) => !leaving(each));
  let memberIds = hypothesis.memberIds;
  let end = Math.min(
    hypothesis.end ?? Number.POSITIVE_INFINITY,
    ...failed.map((each) => each.eventIndex),
  );
  const reasons: Reason[] = failed.map((each) => ({
    condition: endings.undecorated(nameOfNote(heard, each.noteId)),
    isMet: false,
    isFinding: true,
    noteIds: [each.noteId],
  }));
  const tolerated: Pending[] = [];
  const struck = struckAt(heard, eventIndex);
  // Each note outside the chord would cost it little as an ornament, but the costs of several add up, and notes just struck count
  // for little before their length is known; so three or more struck together with none of its members sounding end it here.
  const isLeftBehind =
    eventIndex > hypothesis.start &&
    struck.length >= HARMONY_OF_ORNAMENTS &&
    !soundingAt(heard, eventIndex).some(isMember);
  if (end > eventIndex && isLeftBehind) {
    end = eventIndex;
    reasons.push({
      condition: endings.leftBehind(
        struck.map((note) => nameOf(note.spelling)),
      ),
      isMet: false,
      isFinding: true,
      noteIds: struck.map((note) => note.id),
    });
  }
  if (end > eventIndex)
    for (const note of struck) {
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
        condition: endings.other(nameOf(note.spelling)),
        isMet: false,
        isFinding: true,
        noteIds: [note.id],
      });
      break;
    }
  const ending = Number.isFinite(end) ? end : undefined;
  const kept =
    ending === undefined
      ? memberIds
      : memberIds.filter((id) => (noteOf(heard, id)?.eventIndex ?? 0) < ending);
  const fit = fitOf(heard, hypothesis, kept);
  if (fit > hypothesis.fit)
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
      fit,
      reasons:
        reasons.length > 0 || ending !== hypothesis.end
          ? reasons
          : hypothesis.reasons,
    },
    tolerated: ending === undefined ? tolerated : [],
    resolved: resolved.filter(
      ({ pending }) => ending === undefined || pending.eventIndex < ending,
    ),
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
    fit: fitOf(heard, hypothesis, memberIds),
    reasons: [
      { condition: chordConditions.member, isMet: true, noteIds: memberIds },
    ],
  };
}

export function struckAt(
  heard: Heard,
  eventIndex: number,
): readonly ObservedNote[] {
  return heard.events[eventIndex] === undefined
    ? []
    : (heard.observations.struckByEvent[eventIndex] ?? []);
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
