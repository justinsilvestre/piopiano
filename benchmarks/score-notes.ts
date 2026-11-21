/**
 * Compares the notes written in a score's MusicXML with the notes extracted from it, measure by measure,
 * to show whether the benchmark gives the engine every note of the score.
 * A note is counted where it is struck: it has a pitch, is not a grace note, and does not continue a tie.
 * Notes that continue a tie are kept apart, since an extraction that does not follow a tie strikes its second note again.
 */
import type { Step } from "#state/score/step.ts";
import { firstVisitsOf } from "#state/score/writtenOrder.ts";

/** MIDI pitches in rising order. */
type Pitches = readonly number[];

/** The notes written in one measure: those struck, and those that continue a tie from an earlier note. */
export type WrittenNotes = Readonly<{ struck: Pitches; tied: Pitches }>;

/**
 * A measure whose written and extracted notes differ: the written pitches that were not extracted,
 * the extracted ones that the score ties to an earlier note, and the extracted ones that are not written at all.
 */
export type NoteDifference = Readonly<{
  measureIndex: number;
  missing: Pitches;
  restruck: Pitches;
  added: Pitches;
}>;

const PART = /<part(?:\s[^>]*)?>([\s\S]*?)<\/part>/g;
const MEASURE = /<measure(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/measure>)/g;
const NOTE = /<note(?:\s[^>]*)?>([\s\S]*?)<\/note>/g;
const COMMENT = /<!--[\s\S]*?-->/g;
const UNPLAYED = /<(?:rest|grace)[\s/>]/;
const TIED = /<tied?\s[^>]*type=["']stop["']/;
const SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** The notes written in each measure of the MusicXML, those of every part together, by the measure's position in its part. */
export function writtenNotesOf(musicXml: string): readonly WrittenNotes[] {
  const measures: { struck: number[]; tied: number[] }[] = [];
  for (const [, part = ""] of musicXml.replaceAll(COMMENT, "").matchAll(PART))
    [...part.matchAll(MEASURE)].forEach(([, measure = ""], index) => {
      measures[index] ??= { struck: [], tied: [] };
      for (const [, note = ""] of measure.matchAll(NOTE)) {
        const midi = UNPLAYED.test(note) ? undefined : midiOf(note);
        if (midi === undefined) continue;
        measures[index][TIED.test(note) ? "tied" : "struck"].push(midi);
      }
    });
  return measures.map(({ struck, tied }) => ({
    struck: inRisingOrder(struck),
    tied: inRisingOrder(tied),
  }));
}

/** The pitches struck in each measure of an extracted score of `measureCount` measures, counting each measure the first time it is played. */
export function extractedNotesOf(
  steps: readonly Step[],
  measureCount: number,
): readonly Pitches[] {
  const measures = Array.from({ length: measureCount }, (): number[] => []);
  for (const step of firstVisitsOf(steps))
    for (const note of step.notes)
      if (!note.tiedFromPrevious) measures[step.measureIndex]?.push(note.midi);
  return measures.map(inRisingOrder);
}

/** The measures where the extracted notes differ from the written ones. */
export function noteDifferencesOf(
  written: readonly WrittenNotes[],
  extracted: readonly Pitches[],
): readonly NoteDifference[] {
  return Array.from(
    { length: Math.max(written.length, extracted.length) },
    (_, measureIndex) =>
      differenceOf(
        measureIndex,
        written[measureIndex],
        extracted[measureIndex],
      ),
  ).filter(
    (each) =>
      each.missing.length + each.restruck.length + each.added.length > 0,
  );
}

function differenceOf(
  measureIndex: number,
  written: WrittenNotes = { struck: [], tied: [] },
  extracted: Pitches = [],
): NoteDifference {
  const surplus = without(extracted, written.struck);
  const added = without(surplus, written.tied);
  return {
    measureIndex,
    missing: without(written.struck, extracted),
    restruck: without(surplus, added),
    added,
  };
}

/** The MIDI pitch a note's `<pitch>` element gives, if it has one. */
function midiOf(note: string): number | undefined {
  const field = (name: string) =>
    new RegExp(`<${name}>\\s*([^<\\s]+)\\s*</${name}>`).exec(note)?.[1];
  const semitone = SEMITONES[field("step") ?? ""];
  const octave = field("octave");
  if (semitone === undefined || octave === undefined) return undefined;
  return 12 * (Number(octave) + 1) + semitone + Number(field("alter") ?? 0);
}

/** The pitches of the first list that the second lacks, counting a pitch as often as it occurs. */
function without(pitches: Pitches, others: Pitches): number[] {
  const left = [...others];
  return pitches.filter((pitch) => {
    const at = left.indexOf(pitch);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
}

const inRisingOrder = (pitches: readonly number[]) =>
  [...pitches].sort((one, other) => one - other);
