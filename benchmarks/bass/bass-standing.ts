/**
 * Where a bass on the pitch class the experts have in the bass stands among the engine's bass hypotheses at an event:
 * taken by the likeliest way of hearing, offered behind it, set aside, or never opened, or not to be looked for because the engine's chord lacks the member.
 */
import { isLive } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import { segmentAt } from "#state/harmonicAnalysis/engine/ranking/wayOfHearing.ts";
import { ofKindAt } from "../readings/hypothesis-index.ts";
import type { ReadingAt } from "../readings/reading-standing.ts";
import { isShownAt } from "../readings/shown-at.ts";

/** Where a bass on the experts' pitch class stands, in the order the report lists them: the most serious first. */
export const BASS_STANDINGS = [
  "NeverOpened",
  "SetAside",
  "RankedBehind",
  "MissingMember",
  "Taken",
] as const;

export type BassStanding = (typeof BASS_STANDINGS)[number];

type Note = Pick<ObservedNote, "pitchClass" | "midi" | "spelling">;

/** A snapshot's reading with the notes of its passage, so that the bass hypotheses can be read as the notes they name. */
export type BassReading = ReadingAt &
  Readonly<{
    heard: Readonly<{ observations: Readonly<{ notes: readonly Note[] }> }>;
  }>;

/** The standing of a bass on the pitch class at the event, where the pitch class is undefined if the engine's chord has no such member. */
export function bassStandingOf(
  reading: BassReading,
  event: number,
  pitchClass: number | undefined,
): BassStanding {
  if (pitchClass === undefined) return "MissingMember";
  if (bassNoteTakenAt(reading, event)?.pitchClass === pitchClass)
    return "Taken";
  const onPitchClass = ofKindAt(reading.hypotheses, "Bass", event).filter(
    (each) =>
      each.kind === "Bass" &&
      reading.heard.observations.notes[each.noteId]?.pitchClass === pitchClass,
  );
  if (
    onPitchClass.some((each) => isLive(each) && isShownAt(reading, each, event))
  )
    return "RankedBehind";
  return onPitchClass.length > 0 ? "SetAside" : "NeverOpened";
}

/** The note of the bass hypothesis the likeliest way of hearing takes at the event. */
export function bassNoteTakenAt(
  reading: BassReading,
  event: number,
): Note | undefined {
  const taken = reading.hypotheses.get(
    segmentAt(reading.way, "Bass", event)?.id ?? "",
  );
  return taken?.kind === "Bass"
    ? reading.heard.observations.notes[taken.noteId]
    : undefined;
}
