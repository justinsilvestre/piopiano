/**
 * The outer voices at each event: the bass, the note the harmony stands on, which is not always the lowest note sounding, and the top voice, the melody.
 * Kostka finds the "real" bass by its metric placement, duration, and register (Kostka, Payne & Almén, p. 134),
 * and calls the note a broken figure rises from the primary bass note of its measure (p. 115). In a keyboard texture whose bass strikes a note and rests,
 * the right hand's notes above the rest do not become the bass, so a bass note is kept while its line rests, for a time the analysis assumes.
 * This is the bass observed before the analysis weighs it: the bass layer also hears a note the resting bass's own hand strikes on a beat
 * as a rival reading of the bass, and ranks the two (see `bassHypotheses.ts`).
 * The same holds for the melody resting above an accompaniment, whose notes do not become the melody.
 * A bass note that has stopped sounding gives way to the next note its own hand strikes on a beat at least as strong as its own,
 * whichever line that note continues: the bass is the lowest part of the texture, and in a broken figure its lowest note (pp. 115, 134),
 * and the chord a cadence arrives at usually falls on the stronger beat (p. 149).
 * It also gives way to a note its hand struck since that is still sounding once it has sounded as long as the bass note did,
 * since the real bass is told by its duration as well as by its metric placement and register (p. 134).
 * Kostka names those three cues without saying how to weigh them, and speaks of the left hand only to describe his examples:
 * taking the hand for the part that carries the bass, and comparing the two notes' lengths, are the analysis's own ways of applying the cues.
 */
import { assumptions } from "#state/harmonicAnalysis/engine/assumptions.ts";
import type {
  ObservedEvent,
  ObservedNote,
} from "#state/harmonicAnalysis/engine/observations/observations.ts";

/** Which outer voice: the bass, the lowest, or the top voice, the highest. */
export type Side = "Bass" | "Top";

/**
 * For each event, the id of the note in the given outer voice there, if any. Each event's note depends only on the notes heard by then.
 * A note stays in the voice while its line rests, until a note beyond it on that side sounds or, in the bass, its own hand takes over.
 */
export function outerVoiceByEvent(
  events: readonly ObservedEvent[],
  notes: readonly ObservedNote[],
  nextInLine: ReadonlyMap<number, number>,
  side: Side,
): readonly (number | undefined)[] {
  const found: (number | undefined)[] = [];
  let latest: ObservedNote | undefined;
  for (const event of events) {
    const sounding = event.soundingIds.flatMap((id) => notes[id] ?? []);
    const isHeld = (note: ObservedNote) =>
      isHeldInTheEar(note, event, notes, nextInLine) &&
      !(
        side === "Bass" &&
        (isTakenOverByItsHand(note, event, events, notes) ||
          isOutlastedByItsHand(note, event, sounding))
      );
    const held = latest !== undefined && isHeld(latest) ? [latest] : [];
    latest = outermostOf([...sounding, ...held], side);
    found.push(latest?.id);
  }
  return found;
}

/** Whether a note that has stopped sounding is still heard in its outer voice: its line has struck nothing since, and it was struck recently enough. */
function isHeldInTheEar(
  note: ObservedNote,
  event: ObservedEvent,
  notes: readonly ObservedNote[],
  nextInLine: ReadonlyMap<number, number>,
): boolean {
  const nextId = nextInLine.get(note.id);
  const next = nextId === undefined ? undefined : notes[nextId];
  return (
    (next === undefined || next.onset > event.onset) &&
    event.onset <
      note.onset +
        event.measureLength *
          assumptions.measuresAnOuterVoiceIsHeardThroughRests
  );
}

/** Whether the hand that played the note strikes a note at the event, on a beat at least as strong as the note's own. */
function isTakenOverByItsHand(
  note: ObservedNote,
  event: ObservedEvent,
  events: readonly ObservedEvent[],
  notes: readonly ObservedNote[],
): boolean {
  const isAsStrong =
    event.metricWeight >= (events[note.eventIndex]?.metricWeight ?? 0);
  return (
    isAsStrong && event.struckIds.some((id) => notes[id]?.hand === note.hand)
  );
}

/**
 * Whether a note that has stopped sounding is matched in length by a note its hand struck after it, still sounding at the event:
 * one that has sounded by then at least as long as the note did.
 */
function isOutlastedByItsHand(
  note: ObservedNote,
  event: ObservedEvent,
  sounding: readonly ObservedNote[],
): boolean {
  const length = note.end - note.onset;
  return (
    note.end <= event.onset &&
    sounding.some(
      (each) =>
        each.hand === note.hand &&
        each.onset > note.onset &&
        event.onset - each.onset >= length - TOLERANCE,
    )
  );
}

/** A difference in time this small, in whole notes, is no difference: sums of fractions may differ in their last digits. */
const TOLERANCE = 1e-9;

function outermostOf(
  notes: readonly ObservedNote[],
  side: Side,
): ObservedNote | undefined {
  const isBeyond = (note: ObservedNote, than: ObservedNote) =>
    side === "Bass" ? note.midi < than.midi : note.midi > than.midi;
  return notes.reduce<ObservedNote | undefined>(
    (outermost, note) =>
      outermost === undefined || isBeyond(note, outermost) ? note : outermost,
    undefined,
  );
}
