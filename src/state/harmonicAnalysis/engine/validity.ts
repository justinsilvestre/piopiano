/**
 * The hard constraints every interpretation must meet. They concern consistency with the notes, not style:
 * a span's chord is present when it starts, adjacent spans are different harmonies,
 * and a note outside its chord is not held into a new harmony or across a stronger beat.
 */
import {
  type Context,
  isChordTone,
} from "#state/harmonicAnalysis/engine/context.ts";
import { soundingAt } from "#state/harmonicAnalysis/observations/heard.ts";
import {
  type Chord,
  chordId,
  isSeventhChord,
  pitchClassesOf,
} from "#state/harmonicAnalysis/patterns/chord.ts";

/**
 * Whether an interpretation meets the constraints at the latest event, given that it met them up to the event before.
 * Every constraint concerns a span as it starts or the notes sounding at one event, so checking each event as it comes checks them all.
 */
export function isValidAtLatestEvent(context: Context): boolean {
  const segments = context.interpretation.segments;
  const latest = segments.length - 1;
  const startsNow = segments[latest]?.start === context.heard.eventIndex;
  return (
    (!startsNow || isNewSegmentValid(context, latest)) &&
    areEmbellishmentsHeldWell(context, startsNow)
  );
}

function isNewSegmentValid(context: Context, index: number): boolean {
  const segment = context.interpretation.segments[index];
  if (segment === undefined) return false;
  const members = pitchClassesOf(segment.chord);
  const sounding = soundingAt(context.heard, segment.start);
  const before = context.interpretation.segments[index - 1];
  return (
    sounding.some((note) => members.includes(note.pitchClass)) &&
    (!isSeventhChord(segment.chord) ||
      sounding.some((note) => note.pitchClass === members[3])) &&
    (before === undefined || !isSameHarmony(before.chord, segment.chord))
  );
}

/** The same chord, or one chord with the other's notes plus a seventh: two descriptions of one harmony. */
function isSameHarmony(first: Chord, second: Chord): boolean {
  if (chordId(first) === chordId(second)) return true;
  const firstMembers = pitchClassesOf(first);
  const secondMembers = pitchClassesOf(second);
  return (
    firstMembers[0] === secondMembers[0] &&
    (firstMembers.every((member) => secondMembers.includes(member)) ||
      secondMembers.every((member) => firstMembers.includes(member)))
  );
}

/** Whether no note outside its chord, struck earlier and still sounding, is held into a new span or onto a stronger beat. */
function areEmbellishmentsHeldWell(
  context: Context,
  startsNow: boolean,
): boolean {
  const events = context.heard.events;
  const weight = events[context.heard.eventIndex]?.metricWeight ?? 0;
  return soundingAt(context.heard, context.heard.eventIndex).every(
    (note) =>
      note.eventIndex === context.heard.eventIndex ||
      isChordTone(context, note) ||
      (!startsNow && (events[note.eventIndex]?.metricWeight ?? 0) >= weight),
  );
}
