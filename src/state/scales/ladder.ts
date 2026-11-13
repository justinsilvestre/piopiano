/**
 * The notes a scale or arpeggio steps through, numbered as rungs: rung 0 is the note the ladder is built from, in octave 4,
 * and each rung up is the next note of the shape, spelled as it is written.
 */
import { idiv, modBy, range } from "#core/basics.ts";
import { member } from "#core/list.ts";
import type { Shape, Tonality } from "#state/scales/item.ts";
import type { Direction } from "#state/scales/pitch.ts";
import * as Pitch from "#state/scales/pitch.ts";
import type { Letter, Spelling } from "#state/score/key.ts";

/** `perOctave` is the number of rungs in an octave. A note can be spelled differently going up and going down, as in a melodic minor scale. */
export type Ladder = Readonly<{
  perOctave: number;
  at: (direction: Direction, rung: number) => Pitch.Pitch;
}>;

const major: Tonality = { kind: "Major" };

/**
 * The ladder of a shape in a key, for a hand that starts on a given note.
 * Keyed shapes are built from the key note; chromatic, whole-tone, and diminished-seventh shapes from the hand's starting note.
 */
export function forShape(
  shape: Shape,
  key: Spelling,
  handStart: Spelling,
): Ladder {
  switch (shape.kind) {
    case "Scale":
      return { perOctave: 7, at: scaleNote(pattern(shape.value), key) };
    case "ScaleInThirds":
      return { perOctave: 7, at: scaleNote(pattern(major), key) };
    case "ScaleInSixths":
      return { perOctave: 7, at: scaleNote(pattern(major), key) };
    case "Arpeggio":
      return chord(pattern(shape.tonality), key, [0, 2, 4]);
    case "DominantSeventh":
      return chord(pattern(major), key, [4, 6, 8, 10]);
    case "Chromatic":
      return {
        perOctave: 12,
        at: (direction, rung) => evenStep(1, handStart, direction, rung),
      };
    case "WholeTone":
      return {
        perOctave: 6,
        at: (direction, rung) => evenStep(2, handStart, direction, rung),
      };
    case "DiminishedSeventh":
      return {
        perOctave: 4,
        at: (_direction, rung) => diminishedNote(handStart, rung),
      };
  }
}

/** The rung within the first octave of a ladder that is written with the given spelling, if any. */
export function rungOf(ladder: Ladder, spelling: Spelling): number | undefined {
  return range(0, ladder.perOctave - 1).find((rung) => {
    const written = ladder.at("Up", rung).spelling;
    return (
      written.letter === spelling.letter &&
      written.alteration === spelling.alteration
    );
  });
}

/** The semitones of each degree above the key note, going up and going down. */
function pattern(tonality: Tonality): (direction: Direction) => number[] {
  return (direction) => {
    if (tonality.kind === "Major") return [0, 2, 4, 5, 7, 9, 11];
    switch (tonality.value) {
      case "Natural":
        return naturalMinor;
      case "Harmonic":
        return [0, 2, 3, 5, 7, 8, 11];
      case "Melodic":
        return direction === "Up" ? [0, 2, 3, 5, 7, 9, 11] : naturalMinor;
    }
  };
}

const naturalMinor = [0, 2, 3, 5, 7, 8, 10];

/** A note of the key's scale, one letter per degree, so that its spelling follows the key. */
function scaleNote(
  degrees: (direction: Direction) => number[],
  key: Spelling,
): (direction: Direction, rung: number) => Pitch.Pitch {
  return (direction, rung) => {
    const keyNote = { spelling: key, octave: 4 };
    const semitones = degrees(direction)[modBy(7, rung)] ?? 0;
    return Pitch.spelled(
      Pitch.staffPosition(keyNote) + rung,
      Pitch.midi(keyNote) + 12 * Pitch.floorDiv(rung, 7) + semitones,
    );
  };
}

/** The notes of a chord built from the given degrees of the key's scale, repeated in each octave. */
function chord(
  degrees: (direction: Direction) => number[],
  key: Spelling,
  tones: readonly number[],
): Ladder {
  const count = tones.length;
  const toneAt = (rung: number) =>
    7 * Pitch.floorDiv(rung, count) + (tones[modBy(count, rung)] ?? 0);
  const note = scaleNote(degrees, key);
  return {
    perOctave: count,
    at: (direction, rung) => note(direction, toneAt(rung)),
  };
}

/**
 * Notes an equal number of semitones apart, spelled with sharps going up and flats coming down,
 * except that the starting note keeps its own spelling in every octave.
 */
function evenStep(
  semitones: number,
  start: Spelling,
  direction: Direction,
  rung: number,
): Pitch.Pitch {
  const first = { spelling: start, octave: 4 };
  const distance = semitones * rung;
  if (modBy(12, distance) === 0)
    return Pitch.transpose(idiv(distance, 12), first);
  return Pitch.plainSpelling(direction, Pitch.midi(first) + distance);
}

/**
 * A note of a diminished seventh chord, spelled as a stack of thirds unless that would need a double accidental or a sharp or flat on a white key.
 * The starting note keeps its own spelling in every octave.
 */
function diminishedNote(start: Spelling, rung: number): Pitch.Pitch {
  const first = { spelling: start, octave: 4 };
  if (modBy(4, rung) === 0)
    return Pitch.transpose(Pitch.floorDiv(rung, 4), first);
  const midiNumber = Pitch.midi(first) + 3 * rung;
  const stacked = Pitch.spelled(
    Pitch.staffPosition(first) +
      7 * Pitch.floorDiv(rung, 4) +
      2 * modBy(4, rung),
    midiNumber,
  );
  return isPlain(stacked.spelling)
    ? stacked
    : Pitch.plainSpelling("Up", midiNumber);
}

function isPlain(spelling: Spelling): boolean {
  const unplain: readonly (readonly [Letter, number])[] = [
    ["E", 1],
    ["B", 1],
    ["F", -1],
    ["C", -1],
  ];
  return (
    Math.abs(spelling.alteration) <= 1 &&
    !member([spelling.letter, spelling.alteration], unplain)
  );
}
