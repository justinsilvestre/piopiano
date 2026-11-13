/** The MusicXML of one measure of a scale or arpeggio's score, and of the elements inside it. */
import { idiv } from "#core/basics.ts";
import type { Pitch } from "#state/scales/pitch.ts";
import type { Beam, Event, Value } from "#state/scales/rhythm.ts";
import * as Rhythm from "#state/scales/rhythm.ts";
import type { Staffing } from "#state/scales/staffing.ts";
import type { Key, Letter } from "#state/score/key.ts";

/**
 * One staff's part of a measure. `number` is the staff's number, 1 for the upper staff.
 * `fingers` holds the printed fingers of the measure's struck events in order, one for each note.
 */
export type StaffMeasure = Readonly<{
  number: number;
  events: readonly Event[];
  fingers: readonly (readonly (number | undefined)[])[];
  staffing: Staffing;
  changesClef: boolean;
  startsShift: boolean;
  endsShift: boolean;
}>;

export type Header = Readonly<{
  key: Key | undefined;
  beats: number;
  beatType: number;
  beatsPerMinute: number;
}>;

export function measure(
  header: Header,
  place: Readonly<{ number: number; isLast: boolean; staffCount: number }>,
  staves: readonly StaffMeasure[],
): string {
  const isFirst = place.number === 1;
  const length = Rhythm.measureLength({
    beats: header.beats,
    beatType: header.beatType,
  });
  return [
    `    <measure number="${place.number}">\n`,
    isFirst
      ? firstAttributes(header, place.staffCount, staves) + tempo(header)
      : clefChanges(staves),
    staves
      .map(staffContent)
      .join(`      <backup><duration>${length}</duration></backup>\n`),
    place.isLast
      ? '      <barline location="right"><bar-style>light-heavy</bar-style></barline>\n'
      : "",
    "    </measure>\n",
  ].join("");
}

function firstAttributes(
  header: Header,
  staffCount: number,
  staves: readonly StaffMeasure[],
): string {
  return [
    `      <attributes><divisions>${Rhythm.divisionsPerQuarter}</divisions>`,
    keyElement(header.key),
    `<time><beats>${header.beats}</beats><beat-type>${header.beatType}</beat-type></time>`,
    staffCount > 1 ? `<staves>${staffCount}</staves>` : "",
    staves.map(clefElement).join(""),
    "</attributes>\n",
  ].join("");
}

function clefChanges(staves: readonly StaffMeasure[]): string {
  const changed = staves.filter((staff) => staff.changesClef);
  return changed.length === 0
    ? ""
    : `      <attributes>${changed.map(clefElement).join("")}</attributes>\n`;
}

function clefElement(staff: StaffMeasure): string {
  const [sign, line] =
    staff.staffing.clef === "Treble" ? ["G", "2"] : ["F", "4"];
  return `<clef number="${staff.number}"><sign>${sign}</sign><line>${line}</line></clef>`;
}

/** A key signature counts sharps as positive fifths and flats as negative ones; a minor key has three fewer than the major key on the same note. */
function keyElement(maybeKey: Key | undefined): string {
  if (maybeKey === undefined) return "<key><fifths>0</fifths></key>";
  const [offset, mode] =
    maybeKey.mode === "Minor" ? [-3, "minor"] : [0, "major"];
  const fifths =
    fifthsAboveC(maybeKey.tonic.letter) +
    7 * maybeKey.tonic.alteration +
    offset;
  return `<key><fifths>${fifths}</fifths><mode>${mode}</mode></key>`;
}

function fifthsAboveC(letter: Letter): number {
  switch (letter) {
    case "F":
      return -1;
    case "C":
      return 0;
    case "G":
      return 1;
    case "D":
      return 2;
    case "A":
      return 3;
    case "E":
      return 4;
    case "B":
      return 5;
  }
}

/** The mark names the beat of the time signature, a quarter or a half note, while the playback tempo counts quarter notes, as MusicXML requires. */
function tempo(header: Header): string {
  return [
    '      <direction placement="above"><direction-type><metronome><beat-unit>',
    beatUnit(header.beatType),
    `</beat-unit><per-minute>${header.beatsPerMinute}</per-minute></metronome></direction-type>`,
    `<staff>1</staff><sound tempo="${idiv(header.beatsPerMinute * 4, header.beatType)}"/></direction>\n`,
  ].join("");
}

function beatUnit(beatType: number): string {
  switch (beatType) {
    case 2:
      return "half";
    case 8:
      return "eighth";
    default:
      return "quarter";
  }
}

function staffContent(staff: StaffMeasure): string {
  const byEvent = fingersByEvent(staff.events, staff.fingers);
  const notes = staff.events
    .map((each, index) => event(staff, each, byEvent[index] ?? []))
    .join("");
  return [
    staff.startsShift
      ? octaveShift(staff, shiftType(staff.staffing.octaveShift))
      : "",
    notes,
    staff.endsShift ? octaveShift(staff, "stop") : "",
  ].join("");
}

/** MusicXML names an octave sign by the way the notes are moved on the page: an 8va sign moves them down. */
function shiftType(octaves: number): string {
  return octaves > 0 ? "down" : "up";
}

function octaveShift(staff: StaffMeasure, kind: string): string {
  const placement = staff.staffing.octaveShift > 0 ? "above" : "below";
  return `      <direction placement="${placement}"><direction-type><octave-shift type="${kind}" size="8" number="1"/></direction-type><staff>${staff.number}</staff></direction>\n`;
}

/** Pairs each event with the fingers of its notes, a rest with none. */
function fingersByEvent(
  events: readonly Event[],
  fingers: readonly (readonly (number | undefined)[])[],
): (readonly (number | undefined)[])[] {
  const paired: (readonly (number | undefined)[])[] = [];
  let next = 0;
  for (const each of events) {
    const first = fingers[next];
    if (each.kind === "Struck" && first !== undefined) {
      paired.push(first);
      next++;
    } else paired.push([]);
  }
  return paired;
}

function event(
  staff: StaffMeasure,
  each: Event,
  fingers: readonly (number | undefined)[],
): string {
  if (each.kind === "Rest")
    return `      <note><rest/>${timing(staff.number, each.value)}</note>\n`;
  return each.pitches
    .map((pitch, index) =>
      note(
        staff.number,
        {
          value: each.value,
          isChord: index > 0,
          beam: beamIf(index === 0, each.beam),
          finger: fingers[index],
        },
        pitch,
      ),
    )
    .join("");
}

function beamIf(isFirst: boolean, beam: Beam | undefined): Beam | undefined {
  return isFirst ? beam : undefined;
}

function note(
  staffNumber: number,
  {
    value,
    isChord,
    beam,
    finger,
  }: Readonly<{
    value: Value;
    isChord: boolean;
    beam: Beam | undefined;
    finger: number | undefined;
  }>,
  pitch: Pitch,
): string {
  return [
    "      <note>",
    isChord ? "<chord/>" : "",
    pitchElement(pitch),
    timing(staffNumber, value),
    beam === undefined ? "" : beamElement(beam),
    finger === undefined ? "" : fingeringElement(staffNumber, finger),
    "</note>\n",
  ].join("");
}

/** Prints a finger above the upper staff and below the lower one. */
function fingeringElement(staffNumber: number, finger: number): string {
  const placement = staffNumber === 1 ? "above" : "below";
  return `<notations><technical><fingering placement="${placement}">${finger}</fingering></technical></notations>`;
}

function timing(staffNumber: number, value: Value): string {
  return [
    `<duration>${value.duration}</duration>`,
    `<voice>${staffNumber}</voice>`,
    `<type>${value.name}</type>`,
    value.dotted ? "<dot/>" : "",
    `<staff>${staffNumber}</staff>`,
  ].join("");
}

function pitchElement(pitch: Pitch): string {
  return [
    `<pitch><step>${letterName(pitch.spelling.letter)}</step>`,
    pitch.spelling.alteration === 0
      ? ""
      : `<alter>${pitch.spelling.alteration}</alter>`,
    `<octave>${pitch.octave}</octave></pitch>`,
  ].join("");
}

function beamElement(beam: Beam): string {
  const name = { Begin: "begin", Continue: "continue", End: "end" }[beam];
  return `<beam number="1">${name}</beam>`;
}

function letterName(letter: Letter): string {
  return letter;
}

// biome-ignore lint/suspicious/noShadowRestrictedNames: the name is part of this module's interface.
export function escape(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
