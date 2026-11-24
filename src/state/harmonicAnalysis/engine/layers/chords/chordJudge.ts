/**
 * How the notes of one event bear on a chord hypothesis: it absorbs its members, tolerates notes that can decorate it as embellishing tones,
 * and is contradicted by any other note, which ends its span there. Each note outside the chord is judged by its own line,
 * so that two voices moving together by step decorate it as one would, except where three or more notes outside it are struck together
 * with none of its members sounding, which are heard as a harmony of their own (Temperley, 2001, p. 161).
 * A decoration that the next note in its line fails to complete ends the span before the decoration, even after the span has ended.
 * Where the music stops, the chord still sounding ends there.
 * A six-four chord ends where the third or fifth above its bass sounds over that bass once its sixth and fourth have stopped sounding,
 * unless the next notes struck pass on down by step from it over the same bass, as a passing tone would. The sixth and fourth are embellishing tones that fall by step to the fifth and third
 * above the same bass, so the chord on that bass sounds from there, as V does after a cadential six-four and I after a pedal six-four
 * (Burstein & Straus, pp. 224–25, 235; Kostka, Payne & Almén, pp. 135, 139).
 */

import type {
  ChordHypothesis,
  Reason,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { memberInBassAt } from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import {
  approachOver,
  type Pending,
  roleLeftAs,
} from "#state/harmonicAnalysis/engine/layers/embellishments/decoration.ts";
import {
  bassAt,
  type Heard,
  hasStopped,
  nextInLine,
  noteOf,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Chord,
  chordConditions,
  chordFit,
  familyOf,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Role } from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** Why a chord's span ends, as findings that name the notes that ended it. A chord that ends this way was not misheard: the music moved on. */
const endings = {
  other: (name: string) =>
    `It ends where the ${name} begins, which is neither one of its notes nor a note that can decorate it.`,
  undecorated: (name: string) =>
    `It ends before the ${name}, which did not go on as a note that decorates it would.`,
  sixFourResolved: (name: string) =>
    `It ends where the ${name} sounds over its bass in place of its sixth and fourth, ${SIX_FOUR_RESOLVED}`,
  stopped: "It ends where the music stops.",
  leftBehind: (names: readonly string[]) => {
    const distinct = [...new Set(names)];
    const listed = distinct.map((name) => `the ${name}`).join(" and ");
    return distinct.length === 1
      ? `It ends where ${listed} begins in several voices at once, outside it, with none of its notes sounding.`
      : `It ends where ${listed} begin together, outside it, with none of its notes sounding.`;
  },
} as const;

const SIX_FOUR_RESOLVED =
  "which resolve down by step into the chord on that bass.";

/** Whether the chord is a six-four whose span ended where its sixth and fourth resolved into the chord on its bass. */
export function endsWhereSixFourResolves(hypothesis: ChordHypothesis): boolean {
  return hypothesis.reasons.some(
    (each) => !each.isMet && each.condition.endsWith(SIX_FOUR_RESOLVED),
  );
}

/** How many notes outside a chord, struck together, tend to be heard as a harmony rather than as its ornaments (Temperley, 2001, p. 161). */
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

/**
 * The chord as the notes of the event bear on it. A known pedal struck again beneath it is neither a member nor a decoration of a chord that leaves it out:
 * the pedal goes on beneath the chords above it, which decorate it rather than it them, and it may be struck again (Kostka, Payne & Almén, p. 210).
 */
export function judgeEvent(
  heard: Heard,
  hypothesis: ChordHypothesis,
  eventIndex: number,
  isPedalRestrike: (note: ObservedNote) => boolean = () => false,
): Judgement {
  if (!isLive(hypothesis)) return { hypothesis, tolerated: [], resolved: [] };
  const members = pitchClassesOf(hypothesis.chord);
  const isMember = (note: ObservedNote) => members.includes(note.pitchClass);
  const isPedalBelow = (note: ObservedNote | undefined) =>
    note !== undefined && !isMember(note) && isPedalRestrike(note);
  const pendingBefore = hypothesis.pending.filter(
    (each) => !isPedalBelow(noteOf(heard, each.noteId)),
  );
  const leaving = (pending: Pending) => {
    const note = noteOf(heard, pending.noteId);
    const after = note === undefined ? undefined : nextInLine(heard, note);
    return after?.eventIndex === eventIndex ? after : undefined;
  };
  // A note in place of a six-four's sixth and fourth, or held over a new bass, is answered by the next notes struck, whatever line they join.
  const isAnswered = (pending: Pending) =>
    pending.isSixFourResolution
      ? pending.eventIndex < eventIndex
      : pending.isSuspendedOverBass
        ? pending.eventIndex < eventIndex &&
          struckAt(heard, eventIndex).length > 0 &&
          !isBassAloneUnder(
            heard,
            eventIndex,
            hypothesis.chord,
            [noteOf(heard, pending.noteId)].filter(
              (note) => note !== undefined,
            ),
          )
        : leaving(pending) !== undefined;
  const roleLeft = (pending: Pending): Role | undefined => {
    if (pending.isSixFourResolution)
      return passesOverBass(heard, hypothesis, pending, eventIndex)
        ? "Passing"
        : undefined;
    if (pending.isSuspendedOverBass)
      return suspensionResolvedAt(heard, hypothesis, pending, eventIndex);
    const after = leaving(pending);
    return after === undefined
      ? undefined
      : roleLeftAs(pending, after, isMember(after));
  };
  const failed = pendingBefore.filter(
    (pending) => isAnswered(pending) && roleLeft(pending) === undefined,
  );
  const resolved = pendingBefore.flatMap((pending) => {
    const role = isAnswered(pending) ? roleLeft(pending) : undefined;
    return role === undefined ? [] : [{ pending, role }];
  });
  let pending = pendingBefore.filter((each) => !isAnswered(each));
  let memberIds = hypothesis.memberIds;
  let end = Math.min(
    hypothesis.end ?? Number.POSITIVE_INFINITY,
    ...failed.map((each) => each.eventIndex),
  );
  const reasons: Reason[] = failed.map((each) => ({
    condition: (each.isSixFourResolution
      ? endings.sixFourResolved
      : endings.undecorated)(nameOfNote(heard, each.noteId)),
    isMet: false,
    isFinding: true,
    noteIds: [each.noteId],
  }));
  // Where the music stops, every chord still sounding ends with it, as the passage does.
  if (end > eventIndex && hasStopped(heard) && eventIndex >= heard.eventIndex) {
    end = eventIndex;
    reasons.push({
      condition: endings.stopped,
      isMet: false,
      isFinding: true,
      noteIds: [],
    });
  }
  const tolerated: Pending[] = [];
  const struck = struckAt(heard, eventIndex).filter(
    (note) => !isPedalBelow(note),
  );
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
      if (pending.some((each) => each.noteId === note.id)) continue;
      const isResolution = resolvesSixFour(heard, hypothesis, note);
      const approach = approachOver(
        heard,
        note,
        members,
        [...pendingBefore, ...pending],
        eventIndex === hypothesis.start,
      );
      if (approach !== undefined) {
        const waiting = { ...approach, isSixFourResolution: isResolution };
        pending = [...pending, waiting];
        tolerated.push(waiting);
        continue;
      }
      end = eventIndex;
      reasons.push({
        condition: (isResolution ? endings.sixFourResolved : endings.other)(
          nameOf(note.spelling),
        ),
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

/** The semitones above the bass of the notes that a six-four chord's sixth and fourth resolve to: a minor or major third, and a perfect fifth. */
const FIVE_THREE = [3, 4, 7] as const;

const FIFTH = 2;

/**
 * Whether the note, struck over the bass of a major or minor triad in second inversion heard with all its members, is the third or fifth above that bass,
 * with neither the triad's root nor its third, its fourth and sixth above the bass, still sounding.
 */
function resolvesSixFour(
  heard: Heard,
  hypothesis: ChordHypothesis,
  note: ObservedNote,
): boolean {
  if (
    memberInBassAt(hypothesis, note.eventIndex) !== FIFTH ||
    hypothesis.fit < 1 ||
    !isMajorOrMinor(hypothesis.chord)
  )
    return false;
  const [root, third, fifth] = pitchClassesOf(hypothesis.chord);
  if (fifth === undefined || !isOverBassOf(heard, hypothesis, note.eventIndex))
    return false;
  const above = (note.pitchClass - fifth + 12) % 12;
  return (
    FIVE_THREE.some((each) => each === above) &&
    !soundingAt(heard, note.eventIndex).some(
      (each) => each.pitchClass === root || each.pitchClass === third,
    )
  );
}

/** Whether a note a step below the pending note is struck at the event, over the bass the chord stands on. */
function passesOverBass(
  heard: Heard,
  hypothesis: ChordHypothesis,
  pending: Pending,
  eventIndex: number,
): boolean {
  return (
    isOverBassOf(heard, hypothesis, eventIndex) &&
    struckAt(heard, eventIndex).some((note) => {
      const step = pending.midi - note.midi;
      return step === 1 || step === 2;
    })
  );
}

/** How a note held over a new bass resolves into the chord on it at the event, if it does so over that bass (see `suspensionResolutionOf`). */
function suspensionResolvedAt(
  heard: Heard,
  hypothesis: ChordHypothesis,
  pending: Pending,
  eventIndex: number,
): Role | undefined {
  return isOverBassOf(heard, hypothesis, eventIndex)
    ? suspensionResolutionOf(
        hypothesis.chord,
        pending.midi,
        struckAt(heard, eventIndex),
      )
    : undefined;
}

/**
 * How a note held over a chord's bass is resolved by the notes struck: as a suspension where a member a step below it is struck,
 * and as a retardation where a member a step above it is struck, most often as 7̂ rises to 1̂ at a cadence
 * (Burstein & Straus, pp. 130, 133; Kostka, Payne & Almén, pp. 195, 198).
 */
export function suspensionResolutionOf(
  chord: Chord,
  midi: number,
  struck: readonly ObservedNote[],
): Role | undefined {
  const pitchClasses = pitchClassesOf(chord);
  const isMemberAStepFrom = (note: ObservedNote, step: number) =>
    (step === 1 || step === 2) && pitchClasses.includes(note.pitchClass);
  if (struck.some((note) => isMemberAStepFrom(note, midi - note.midi)))
    return "Suspension";
  if (struck.some((note) => isMemberAStepFrom(note, note.midi - midi)))
    return "Retardation";
  return undefined;
}

/** Whether the bass at the event is the note the chord stands on there, as the joint path last heard the bass under it, by pitch class. */
function isOverBassOf(
  heard: Heard,
  hypothesis: ChordHypothesis,
  eventIndex: number,
): boolean {
  const bass = pitchClassesOf(hypothesis.chord)[
    memberInBassAt(hypothesis, eventIndex)
  ];
  return bass !== undefined && bassAt(heard, eventIndex)?.pitchClass === bass;
}

function isMajorOrMinor(chord: Chord): boolean {
  return (
    familyOf(chord) === "Triad" &&
    (chord.quality === "Major" || chord.quality === "Minor")
  );
}

/** The id of the chord read as ending at the given event. */
function boundedIdOf(hypothesis: ChordHypothesis, end: number): string {
  return hypothesis.id.replace(
    /^chord:\d+:/,
    `chord:${hypothesis.start}-${end}:`,
  );
}

/**
 * The six-four judged, closed where its span ended where its sixth and fourth resolved, at an event where the reading of it that stops there is already heard.
 * That reading says the same, so it takes the six-four's place.
 */
export function withoutRepeatedEnding(
  hypotheses: ReadonlyMap<string, unknown>,
  judged: ChordHypothesis,
): ChordHypothesis {
  return judged.status === "Ended" &&
    judged.end !== undefined &&
    endsWhereSixFourResolves(judged) &&
    judged.id !== boundedIdOf(judged, judged.end) &&
    hypotheses.has(boundedIdOf(judged, judged.end))
    ? { ...judged, status: "Closed" }
    : judged;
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
    id: boundedIdOf(hypothesis, end),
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

/**
 * Whether the event strikes nothing or only its bass, on a member of the chord, while the notes held above still sound.
 * The bass may move to another tone of the chord while a suspension resolves (Kostka, Payne & Almén, p. 196),
 * and other tones, chord tones among them, may come between a suspension and its resolution (p. 197).
 * Hearing a bass note struck alone between the held notes and their resolution as part of the same figure is the analysis's inference from these pages.
 */
export function isBassAloneUnder(
  heard: Heard,
  event: number,
  chord: Chord,
  held: readonly ObservedNote[],
): boolean {
  const [only, ...others] = struckAt(heard, event);
  if (only === undefined) return true;
  const sounding = soundingAt(heard, event);
  return (
    others.length === 0 &&
    only.id === bassAt(heard, event)?.id &&
    pitchClassesOf(chord).includes(only.pitchClass) &&
    held.every((note) => sounding.some((each) => each.id === note.id))
  );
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
