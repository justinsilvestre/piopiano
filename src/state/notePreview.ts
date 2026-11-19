/**
 * A short passage that shows a palette's colors on a score: a G major scale, whose F♯ the key signature raises,
 * then notes with a written sharp, flat, and natural, ending on a half note.
 */
import type { Key } from "#state/score/key.ts";
import type { KeySignature } from "#state/score/keySignature.ts";

export const key = {
  tonic: { letter: "G", alteration: 0 },
  mode: "Major",
} as const satisfies Key;

export const signature = {
  fifths: 1,
  mode: "Major",
} as const satisfies KeySignature;

type PreviewNote = Readonly<{
  step: string;
  octave: number;
  alter?: number;
  accidental?: string;
  isHalf?: boolean;
}>;

const MEASURES: readonly (readonly PreviewNote[])[] = [
  [
    { step: "G", octave: 4 },
    { step: "A", octave: 4 },
    { step: "B", octave: 4 },
    { step: "C", octave: 5 },
  ],
  [
    { step: "D", octave: 5 },
    { step: "E", octave: 5 },
    { step: "F", octave: 5, alter: 1 },
    { step: "G", octave: 5 },
  ],
  [
    { step: "C", octave: 5, alter: 1, accidental: "sharp" },
    { step: "B", octave: 4, alter: -1, accidental: "flat" },
    { step: "F", octave: 5, accidental: "natural", isHalf: true },
  ],
];

const ATTRIBUTES =
  "<attributes><divisions>1</divisions><key><fifths>1</fifths><mode>major</mode></key>" +
  "<time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>";

export const musicXml =
  '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1">' +
  '<part-list><score-part id="P1"><part-name print-object="no">Piano</part-name></score-part></part-list>' +
  `<part id="P1">${MEASURES.map(measureXml).join("")}</part></score-partwise>`;

function measureXml(notes: readonly PreviewNote[], index: number): string {
  const attributes = index === 0 ? ATTRIBUTES : "";
  return `<measure number="${index + 1}">${attributes}${notes.map(noteXml).join("")}</measure>`;
}

function noteXml(note: PreviewNote): string {
  const alter = note.alter ? `<alter>${note.alter}</alter>` : "";
  const accidental = note.accidental
    ? `<accidental>${note.accidental}</accidental>`
    : "";
  const [duration, type] = note.isHalf ? [2, "half"] : [1, "quarter"];
  return `<note><pitch><step>${note.step}</step>${alter}<octave>${note.octave}</octave></pitch><duration>${duration}</duration><type>${type}</type>${accidental}</note>`;
}
