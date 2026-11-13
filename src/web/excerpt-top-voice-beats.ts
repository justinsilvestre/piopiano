import { timeAdvance } from "#web/excerpt-pickup.ts";
import { staffOf } from "#web/excerpt-pitch.ts";
import type { Placed } from "#web/excerpt-top-voice.ts";
import { beamCount, beamTogether } from "#web/excerpt-top-voice-marks.ts";

const TOLERANCE = 1e-6;

/**
 * Beams a measure's line again so that each group of eighth notes or shorter values lies within one beat.
 * A rest, a longer note, or the start of the next beat ends a group, and a note left alone in its beat loses its beams.
 */
export function beamByBeat(line: Placed[], beat: number) {
  const runs: Element[][] = [];
  let lastBeat = -1;
  let lastEnd = -1;
  for (const { element, start } of line) {
    const beatIndex = Math.floor(start / beat + TOLERANCE);
    const joins =
      beatIndex === lastBeat && Math.abs(start - lastEnd) < TOLERANCE;
    if (!isBeamable(element)) lastBeat = -1;
    else if (joins) runs.at(-1)?.push(element);
    else runs.push([element]);
    if (isBeamable(element)) lastBeat = beatIndex;
    lastEnd = start + durationOf(element);
  }
  for (const run of runs) beamTogether(run);
}

/** Beams each voice of each staff in a measure again by the beat, as `beamByBeat` does, and gives each chord tone the beams of its chord. */
export function beamVoicesByBeat(measure: Element, beat: number) {
  const lines = new Map<string, Placed[]>();
  for (const placed of placedNotes(measure)) {
    if (placed.element.querySelector(":scope > :is(chord, grace)")) continue;
    const voice = placed.element.querySelector(":scope > voice")?.textContent;
    const key = `${staffOf(placed.element)}/${voice ?? "1"}`;
    lines.set(key, [...(lines.get(key) ?? []), placed]);
  }
  for (const line of lines.values()) beamByBeat(line, beat);
  copyBeamsToChordTones(measure);
}

/** The notes of a measure, each with where it starts in divisions from the measure's start. */
export function placedNotes(measure: Element): Placed[] {
  const placed: Placed[] = [];
  let position = 0;
  let lastStart = 0;
  for (const child of measure.children) {
    const isChordTone = child.querySelector(":scope > chord") !== null;
    const start = isChordTone ? lastStart : position;
    if (child.tagName === "note") {
      if (!isChordTone) lastStart = position;
      placed.push({ element: child, start });
    }
    position += timeAdvance(child);
  }
  return placed;
}

/**
 * The length of a beat in quarter notes under the measure's time signature, or `null` when it states none:
 * a dotted quarter in compound meters such as 6/8, and otherwise the value of the signature's lower number.
 */
export function beatOf(measure: Element): number | null {
  const time = measure.querySelector(":scope > attributes > time");
  const beats = Number(time?.querySelector(":scope > beats")?.textContent);
  const beatType = Number(
    time?.querySelector(":scope > beat-type")?.textContent,
  );
  if (!(beats > 0 && beatType > 0)) return null;
  return beatType === 8 && beats % 3 === 0 ? 1.5 : 4 / beatType;
}

function isBeamable(note: Element): boolean {
  return (
    beamCount(note) > 0 && !note.querySelector(":scope > :is(rest, grace)")
  );
}

function durationOf(note: Element): number {
  return Number(note.querySelector(":scope > duration")?.textContent ?? 0);
}

function copyBeamsToChordTones(measure: Element) {
  let chord: Element | undefined;
  for (const note of measure.querySelectorAll(":scope > note")) {
    if (!note.querySelector(":scope > chord")) {
      chord = note;
      continue;
    }
    for (const old of note.querySelectorAll(":scope > beam")) old.remove();
    const after = note.querySelector(":scope > :is(notations, lyric, play)");
    for (const beam of chord?.querySelectorAll(":scope > beam") ?? [])
      note.insertBefore(beam.cloneNode(true), after);
  }
}
