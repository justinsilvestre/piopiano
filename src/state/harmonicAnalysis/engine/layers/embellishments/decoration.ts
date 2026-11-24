/**
 * Whether a note outside a chord can decorate it as an embellishing tone.
 * Such a note is checked against the note before it in its line as it is struck,
 * and stays pending until the next note in its line shows how it is left, since an embellishing tone is defined by how it is approached and left
 * (Kostka, Payne & Almén, p. 186). It waits only within its reach (see `answerReach.ts`); past that it lapses, and neither decorates the chord nor ends it.
 */
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import {
  type Heard,
  previousInLine,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  isWithinReach,
  type Reach,
} from "#state/harmonicAnalysis/engine/observations/impliedVoice.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { PitchClass } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import {
  type Motion,
  motionBetween,
  type Role,
  roleInLine,
  rolesApproached,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";

/** A note outside a chord, waiting for the next note in its line. */
export type Pending = Readonly<{
  noteId: number;
  midi: number;
  eventIndex: number;
  approach: Motion;
  /** Whether the line reached the note moving up (1), down (-1), or neither (0). */
  direction: number;
  beforeMidi: number;
  /** Whether the note is reached from a member of the chord, directly or through a chromatic passing tone, rather than from a first passing tone. */
  isFromMember: boolean;
  /** Whether the note sounds as the chord arrives, which makes it accented. */
  isAtChordStart: boolean;
  /** Whether the note takes the place of a six-four chord's sixth and fourth over its bass, so that it decorates the chord only by passing on over that bass. */
  isSixFourResolution: boolean;
  /** Whether the note is held over a new bass from the chord before, so that it decorates the chord on that bass only by resolving by step into it as the next notes are struck. */
  isSuspendedOverBass: boolean;
}>;

/**
 * How the note outside the chord is reached, or undefined when it cannot begin an embellishing tone over it.
 * By step, it must come from a member, or go onward from a passing tone that came from one, as two passing tones fill a fourth.
 * A note that a chromatic passing tone arrives at counts as reached from the member the passing tone left.
 * By common tone, it must sound as the chord arrives, as a suspension or retardation does.
 * By leap, it must sound as the chord arrives, as an accented appoggiatura does, while the analysis assumes that leaps decorate only where chords begin,
 * unless it is the second tone of a neighbor group.
 */
export function approachOver(
  heard: Heard,
  note: ObservedNote,
  members: readonly PitchClass[],
  pending: readonly Pending[],
  isAtChordStart: boolean,
): Pending | undefined {
  const before = previousInLine(heard, note);
  if (before === undefined) return undefined;
  const approach = motionBetween(before.midi, note.midi);
  const direction = Math.sign(note.midi - before.midi);
  const passingFrom = pending.find(
    (each) =>
      each.noteId === before.id &&
      each.approach === "Step" &&
      each.isFromMember &&
      each.direction === direction,
  );
  const isFromMember =
    members.includes(before.pitchClass) ||
    (passingFrom !== undefined &&
      isChromaticArrival(heard, before, note, passingFrom));
  const isSecondPassing = passingFrom !== undefined;
  const isAllowed =
    approach === "CommonTone"
      ? isAtChordStart
      : approach === "Step"
        ? isFromMember || isSecondPassing
        : isAtChordStart ||
          !assumptions.leapsDecorateOnlyWhereChordsBegin ||
          isNeighborGroupSecond(pending, before.id, note.midi);
  if (!isAllowed) return undefined;
  return {
    noteId: note.id,
    midi: note.midi,
    eventIndex: note.eventIndex,
    approach,
    direction,
    beforeMidi: before.midi,
    isFromMember,
    isAtChordStart,
    isSixFourResolution: false,
    isSuspendedOverBass: false,
  };
}

/**
 * Whether the passing tone before the note is chromatic, a half step from the note before it with the same letter, and the note completes the whole step it fills.
 * A chromatic passing tone connects two tones a whole step apart, as G♯ connects G and A (Kostka, Payne & Almén, p. 187),
 * and the diatonic tone it leads to passes on from the tone before it, as F does after E♭ and E♮ (p. 212).
 */
function isChromaticArrival(
  heard: Heard,
  passing: ObservedNote,
  note: ObservedNote,
  { beforeMidi, direction }: Pending,
): boolean {
  const left = previousInLine(heard, passing);
  return (
    left !== undefined &&
    left.spelling.letter === passing.spelling.letter &&
    note.midi - beforeMidi === 2 * direction
  );
}

/**
 * Whether a note reached by leap is the second tone of a neighbor group: the note before it stepped away from a member,
 * and this one lies a step from that member on its other side, so that it can step back to it.
 */
function isNeighborGroupSecond(
  pending: readonly Pending[],
  beforeId: number,
  midi: number,
): boolean {
  return pending.some((each) => {
    const side = Math.sign(each.midi - each.beforeMidi);
    const distance = midi - each.beforeMidi;
    return (
      each.noteId === beforeId &&
      each.approach === "Step" &&
      each.isFromMember &&
      Math.sign(distance) === -side &&
      Math.abs(distance) <= 2
    );
  });
}

/** The pending notes whose line may still answer them at the event, given the reach of each. The same list when none has lapsed. */
export function pendingWithinReach(
  pending: readonly Pending[],
  reachOfNote: (noteId: number) => Reach,
  event: number,
): readonly Pending[] {
  const kept = pending.filter((each) =>
    isWithinReach(reachOfNote(each.noteId), event),
  );
  return kept.length === pending.length ? pending : kept;
}

/** The roles the pending note can still take. A note reached from a passing tone can only be a second passing tone. */
export function rolesOf(pending: Pending): readonly Role[] {
  const roles = rolesApproached(pending.approach, pending.isAtChordStart);
  return pending.approach === "Step" && !pending.isFromMember
    ? roles.filter((role) => role === "Passing")
    : roles;
}

/**
 * The role the next note in the line completes for the pending note, if it completes one.
 * The note it goes to must be a member of the chord, except where the embellishing tone leads on to the next chord:
 * a passing tone that came from a member, an incomplete neighbor left by leap, and an anticipation.
 */
export function roleLeftAs(
  pending: Pending,
  after: ObservedNote,
  isAfterMember: boolean,
): Role | undefined {
  const role = roleInLine(pending.beforeMidi, pending.midi, after.midi);
  if (role === undefined || !rolesOf(pending).includes(role)) return undefined;
  switch (role) {
    case "Passing":
      return isAfterMember || pending.isFromMember ? role : undefined;
    case "IncompleteNeighbor":
      return pending.approach === "Step" || isAfterMember ? role : undefined;
    case "Anticipation":
      return role;
    default:
      return isAfterMember ? role : undefined;
  }
}

export function isLeftWell(
  pending: Pending,
  after: ObservedNote,
  isAfterMember: boolean,
): boolean {
  return roleLeftAs(pending, after, isAfterMember) !== undefined;
}
