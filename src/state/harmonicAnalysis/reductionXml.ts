/**
 * Writes a textural reduction as MusicXML on a grand staff: the notes above the bass on the upper staff, the bass on the lower,
 * each sonority lasting as long as its chord, tied across bar lines, with rests where no chord is heard.
 */
import type {
  Analysis,
  AnalysisNote,
} from "#state/harmonicAnalysis/analysis.ts";
import type { Sonority } from "#state/harmonicAnalysis/reduction.ts";

/** Divisions of a quarter note: fine enough for a dotted thirty-second. */
const DIVISIONS = 16;
const WHOLE = DIVISIONS * 4;

/** The note values a length is written with, longest first, as their length in divisions, their type, and whether they are dotted. */
const VALUES = [
  [WHOLE, "whole", false],
  [(WHOLE * 3) / 4, "half", true],
  [WHOLE / 2, "half", false],
  [(WHOLE * 3) / 8, "quarter", true],
  [WHOLE / 4, "quarter", false],
  [(WHOLE * 3) / 16, "eighth", true],
  [WHOLE / 8, "eighth", false],
  [(WHOLE * 3) / 32, "16th", true],
  [WHOLE / 16, "16th", false],
  [WHOLE / 32, "32nd", false],
] as const;

const LETTER_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

type Staff = "Upper" | "Lower";

/** The reduction's MusicXML, through the end of the measure that holds the given time, so that it grows as the music is heard. */
export function reductionXml(
  analysis: Analysis,
  sonorities: readonly Sonority[],
  until: number = analysis.length,
): string {
  const measureCount = Math.max(1, Math.ceil(until / analysis.measureLength));
  const measures = Array.from({ length: measureCount }, (_, index) =>
    measureXml(analysis, sonorities, index),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name></part-name></score-part></part-list>
  <part id="P1">
${measures.join("\n")}
  </part>
</score-partwise>`;
}

function measureXml(
  analysis: Analysis,
  sonorities: readonly Sonority[],
  index: number,
): string {
  const start = index * analysis.measureLength;
  const end = start + analysis.measureLength;
  const length = units(analysis.measureLength);
  const attributes = index === 0 ? attributesXml(analysis) : "";
  return `    <measure number="${analysis.firstMeasureNumber + index}">${attributes}
${staffXml(sonorities, start, end, "Upper")}
      <backup><duration>${length}</duration></backup>
${staffXml(sonorities, start, end, "Lower")}
    </measure>`;
}

function attributesXml(analysis: Analysis): string {
  const beats = Math.round(analysis.measureLength / analysis.beatLength);
  const beatType = Math.round(1 / analysis.beatLength);
  return `<attributes><divisions>${DIVISIONS}</divisions><key><fifths>0</fifths></key><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>`;
}

/** One staff of one measure: each sonority's notes for the part of it in the measure, and rests between. */
function staffXml(
  sonorities: readonly Sonority[],
  start: number,
  end: number,
  staff: Staff,
): string {
  const parts: string[] = [];
  let at = start;
  for (const sonority of sonorities) {
    const from = Math.max(sonority.start, start);
    const to = Math.min(sonority.end, end);
    if (to <= from) continue;
    if (from > at) parts.push(...restsXml(units(from - at), staff));
    const notes =
      staff === "Upper" ? sonority.upper : [sonority.bass ?? []].flat();
    const tied = {
      fromBefore: sonority.start < start,
      intoAfter: sonority.end > end,
    };
    parts.push(...soundedXml(notes, units(to - from), staff, tied));
    at = to;
  }
  if (end > at) parts.push(...restsXml(units(end - at), staff));
  return parts.join("\n");
}

type Ties = Readonly<{ fromBefore: boolean; intoAfter: boolean }>;

/** The notes held for the length, written as tied values, or rests if there are none. */
function soundedXml(
  notes: readonly AnalysisNote[],
  length: number,
  staff: Staff,
  ties: Ties,
): readonly string[] {
  if (notes.length === 0) return restsXml(length, staff);
  const values = valuesOf(length);
  return values.flatMap((value, index) => {
    const isTiedFrom = index > 0 || ties.fromBefore;
    const isTiedInto = index < values.length - 1 || ties.intoAfter;
    return notes.map((note, chordIndex) =>
      noteXml(value, staff, {
        pitch: pitchXml(note),
        isChord: chordIndex > 0,
        isTiedFrom,
        isTiedInto,
      }),
    );
  });
}

function restsXml(length: number, staff: Staff): readonly string[] {
  return valuesOf(length).map((value) =>
    noteXml(value, staff, {
      pitch: "<rest/>",
      isChord: false,
      isTiedFrom: false,
      isTiedInto: false,
    }),
  );
}

type Value = (typeof VALUES)[number];

function noteXml(
  [duration, type, isDotted]: Value,
  staff: Staff,
  {
    pitch,
    isChord,
    isTiedFrom,
    isTiedInto,
  }: Readonly<{
    pitch: string;
    isChord: boolean;
    isTiedFrom: boolean;
    isTiedInto: boolean;
  }>,
): string {
  const ties = [isTiedFrom ? "stop" : "", isTiedInto ? "start" : ""].filter(
    (each) => each !== "",
  );
  const tieXml = ties.map((each) => `<tie type="${each}"/>`).join("");
  const tiedXml =
    ties.length === 0
      ? ""
      : `<notations>${ties.map((each) => `<tied type="${each}"/>`).join("")}</notations>`;
  const voice = staff === "Upper" ? 1 : 5;
  const number = staff === "Upper" ? 1 : 2;
  return `      <note>${isChord ? "<chord/>" : ""}${pitch}<duration>${duration}</duration>${tieXml}<voice>${voice}</voice><type>${type}</type>${isDotted ? "<dot/>" : ""}<staff>${number}</staff>${tiedXml}</note>`;
}

function pitchXml(note: AnalysisNote): string {
  const { letter, alter } = note.spelling;
  const octave =
    Math.round((note.midi - alter - (LETTER_SEMITONES[letter] ?? 0)) / 12) - 1;
  const alterXml = alter === 0 ? "" : `<alter>${alter}</alter>`;
  return `<pitch><step>${letter}</step>${alterXml}<octave>${octave}</octave></pitch>`;
}

/** The note values that add up to the length, in divisions, longest first. */
function valuesOf(length: number): readonly Value[] {
  const values: Value[] = [];
  let left = length;
  for (const value of VALUES)
    while (left >= value[0]) {
      values.push(value);
      left -= value[0];
    }
  return values;
}

/** A length in whole notes, in divisions. */
function units(length: number): number {
  return Math.round(length * WHOLE);
}
