import { filledLength, timeAdvance } from "./excerpt-pickup";
import { midiOf, readPitch, staffOf } from "./excerpt-pitch";
import { beamByBeat, beatOf } from "./excerpt-top-voice-beats";
import { takeChordMarks } from "./excerpt-top-voice-chord-marks";
import { rebuildLine } from "./excerpt-top-voice-line";
import {
  type BeamGroups,
  beamGroups,
  removeUnmatchedSlurs,
  repairBeams,
} from "./excerpt-top-voice-marks";

const UPPER_STAFF = 1;
const TOLERANCE = 1e-6;

/** A note element with where it starts in its measure, in divisions of a quarter note. */
export type Placed = { element: Element; start: number };

/** A kept note that still sounds, or that a tie carries on into the note starting where it ends. */
type Sounding = { midi: number; end: number; tiesOn: boolean };

/**
 * Keeps only the highest note at each moment on the upper staff, which the right hand plays, written as one voice.
 * At each point where notes begin, the highest is kept unless a note kept earlier still sounds at or above it,
 * and a tied note is kept when the note it continues was. Gaps are filled with the staff's own rests where they fit, and with new rests otherwise.
 * Grace notes on the staff are left out, beams and slurs broken by the change are mended or removed,
 * and the eighth notes and shorter values of a measure that lost notes are beamed again by the beat.
 */
export function keepTopVoice(measures: Element[]) {
  let divisions = 1;
  let beat = 1;
  let measureStart = 0;
  let sounding: Sounding[] = [];
  const line: Element[] = [];
  const rebuilt: [Placed[], number][] = [];
  const groups: BeamGroups = { groups: new Map(), sizes: new Map() };
  for (const [index, measure] of measures.entries()) {
    divisions = divisionsIn(measure) ?? divisions;
    beat = beatOf(measure) ?? beat;
    const notes = upperNotes(measure);
    beamGroups(
      notes.map((each) => each.element),
      index,
      groups,
    );
    const kept = new Set<Element>();
    for (const [start, starting] of byStart(notes)) {
      const time = measureStart + start / divisions;
      sounding = sounding.filter((each) => isStillSounding(each, time));
      for (const note of chosenAt(starting, sounding, time)) {
        kept.add(note);
        sounding.push(soundingOf(note, time, divisions));
        if (!isContinuation(note)) takeChordMarks(note, starting);
      }
    }
    const length = filledLength(measure);
    const keptNotes = sortedByStart(
      notes.filter((each) => kept.has(each.element)),
    );
    if (needsRebuilding(notes, kept)) {
      rebuildLine(measure, notes, kept, length);
      rebuilt.push([keptNotes, beat * divisions]);
    }
    line.push(...keptNotes.map((each) => each.element));
    measureStart += length / divisions;
  }
  repairBeams(line, groups);
  for (const [notes, beatLength] of rebuilt) beamByBeat(notes, beatLength);
  removeUnmatchedSlurs(line);
}

/** Whether the staff loses a note or is written in more than one voice. */
function needsRebuilding(notes: Placed[], kept: Set<Element>): boolean {
  const voices = new Set(
    notes.map(
      (each) => each.element.querySelector(":scope > voice")?.textContent,
    ),
  );
  return (
    voices.size > 1 ||
    notes.some(
      (each) => readPitch(each.element) !== null && !kept.has(each.element),
    )
  );
}

/** The pitched notes, grace notes, and rests of the upper staff, each with where it starts. */
export function upperNotes(measure: Element): Placed[] {
  const placed: Placed[] = [];
  let position = 0;
  let lastStart = 0;
  for (const child of measure.children) {
    const isChordTone = child.querySelector(":scope > chord") !== null;
    const start = isChordTone ? lastStart : position;
    if (child.tagName === "note") {
      if (!isChordTone) lastStart = position;
      if (staffOf(child) === UPPER_STAFF)
        placed.push({ element: child, start });
    }
    position += timeAdvance(child);
  }
  return placed;
}

function sortedByStart(notes: Placed[]): Placed[] {
  return [...notes].sort((a, b) => a.start - b.start);
}

function byStart(notes: Placed[]): [number, Element[]][] {
  const groups = new Map<number, Element[]>();
  for (const { element, start } of notes)
    if (isPlayed(element))
      groups.set(start, [...(groups.get(start) ?? []), element]);
  return [...groups].sort(([a], [b]) => a - b);
}

/** The continuations of kept ties, and then the highest note struck here when nothing kept sounds at or above it. */
function chosenAt(
  starting: Element[],
  sounding: Sounding[],
  time: number,
): Element[] {
  const continued = starting.filter(
    (note) =>
      isContinuation(note) &&
      sounding.some((each) => each.midi === midiOfNote(note)),
  );
  const top = starting
    .filter((note) => !isContinuation(note))
    .sort((a, b) => midiOfNote(b) - midiOfNote(a))[0];
  const above = [
    ...sounding
      .filter((each) => each.end > time + TOLERANCE)
      .map((each) => each.midi),
    ...continued.map(midiOfNote),
  ];
  const isHighest = top && above.every((midi) => midi < midiOfNote(top));
  return isHighest ? [...continued, top] : continued;
}

function isStillSounding(sounding: Sounding, time: number): boolean {
  return (
    sounding.end > time + TOLERANCE ||
    (sounding.tiesOn && Math.abs(sounding.end - time) < TOLERANCE)
  );
}

function soundingOf(note: Element, time: number, divisions: number): Sounding {
  const duration = Number(
    note.querySelector(":scope > duration")?.textContent ?? 0,
  );
  return {
    midi: midiOfNote(note),
    end: time + duration / divisions,
    tiesOn: note.querySelector(":scope > tie[type=start]") !== null,
  };
}

function isPlayed(note: Element): boolean {
  return (
    readPitch(note) !== null && !note.querySelector(":scope > :is(grace, cue)")
  );
}

function isContinuation(note: Element): boolean {
  return note.querySelector(":scope > tie[type=stop]") !== null;
}

function midiOfNote(note: Element): number {
  const pitch = readPitch(note);
  return pitch ? midiOf(pitch) : 0;
}

function divisionsIn(measure: Element): number | null {
  const divisions = Number(
    measure.querySelector(":scope > attributes > divisions")?.textContent,
  );
  return divisions > 0 ? divisions : null;
}
