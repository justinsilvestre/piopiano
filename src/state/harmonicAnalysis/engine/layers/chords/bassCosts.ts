/**
 * What each bass hypothesis costs a path through the music, from the cues Kostka gives for finding the real bass:
 * metric placement, duration, and register (Kostka, Payne & Almén, p. 134).
 * A bass note arriving on a weak beat or far above the bass before it costs more, and so does a bass note heard on through silence, the more so once its line has moved on.
 * The numbers are a measure for comparing rival hypotheses, never shown to the user.
 * Kostka gives the cues but no amounts, so the size of each cost below is a choice, not from the source.
 */
import type { BassHypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  eventOf,
  type Heard,
  nextInPart,
  noteOf,
  soundingAt,
} from "#state/harmonicAnalysis/engine/observations/heard.ts";
import {
  firstEventFrom,
  notesStruckBetween,
} from "#state/harmonicAnalysis/engine/observations/heardBetween.ts";
import { beatLengthOf } from "#state/harmonicAnalysis/engine/observations/metricWeight.ts";
import type { ObservedNote } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import type { Stage } from "#state/harmonicAnalysis/engine/ranking/pathStage.ts";

/** The metric weight of a downbeat, the strongest a moment can have. */
const STRONGEST = 5;

/** A new bass costs this much, and more the weaker the beat it arrives on, by the second amount for each level. Both sizes are a choice, not from the source. */
const BASS_CHANGE = 0.5;
const PER_WEAKER_LEVEL = 0.25;

/** A new bass costs this much for each octave it lies above the lowest note of the measure before it. Its size is a choice, not from the source. */
const PER_OCTAVE_HIGHER = 1;

/** A bass note costs this much for each beat it is heard on after it stops sounding. Its size is a choice, not from the source. */
const SILENT_PER_BEAT = 0.5;

/** And this much more for each such beat after its line has moved on to another note, since the line may be carrying the bass with it. Its size is a choice, not from the source. */
const LINE_MOVED_PER_BEAT = 1.5;

/** An event with notes sounding and no bass costs more than any bass would. Its size is a choice, not from the source. */
const BASSLESS = 10;

/** A bass hypothesis as a path takes it in. */
export function bassStage(heard: Heard, bass: BassHypothesis): Stage {
  const note = noteOf(heard, bass.noteId);
  const weight = eventOf(heard, bass.start)?.metricWeight ?? STRONGEST;
  return {
    id: bass.id,
    start: bass.start,
    end: bass.end,
    // A bass heard on through a rest may give way to any bass that begins while it lasts.
    isLeftAnywhere: true,
    costAt: (event) =>
      note === undefined ? 0 : heldCostAt(heard, note, event),
    entryCost:
      BASS_CHANGE +
      (STRONGEST - weight) * PER_WEAKER_LEVEL +
      (note === undefined ? 0 : octavesAboveBefore(heard, note, bass.start)) *
        PER_OCTAVE_HIGHER,
  };
}

/** What an event costs a path that gives it no bass. */
export function basslessCostAt(heard: Heard, event: number): number {
  return soundingAt(heard, event).length > 0 ? BASSLESS : 0;
}

/** What the stretch from the event to the next one heard costs a bass note for the part of it in which the note is silent. */
function heldCostAt(heard: Heard, note: ObservedNote, event: number): number {
  const at = eventOf(heard, event);
  if (at === undefined) return 0;
  const until = eventOf(heard, event + 1)?.onset ?? heard.time;
  const silent = Math.max(0, until - Math.max(at.onset, note.end));
  const next = nextInPart(heard, note);
  const hasLineMoved = next !== undefined && next.onset <= at.onset;
  return (
    (silent / beatLengthOf(at.timeSignature)) *
    (SILENT_PER_BEAT + (hasLineMoved ? LINE_MOVED_PER_BEAT : 0))
  );
}

/** How many octaves the note lies above the lowest note struck in the measure before the event, or none if nothing was. */
function octavesAboveBefore(
  heard: Heard,
  note: ObservedNote,
  start: number,
): number {
  const at = eventOf(heard, start);
  if (at === undefined) return 0;
  const measureBefore = firstEventFrom(heard, at.onset - at.measureLength);
  const lowest = Math.min(
    ...notesStruckBetween(heard, measureBefore, start).map((each) => each.midi),
  );
  return Number.isFinite(lowest) ? Math.max(0, (note.midi - lowest) / 12) : 0;
}
