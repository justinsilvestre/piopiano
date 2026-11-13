/**
 * The step model of a score: the sequence of moments at which notes begin, in performance order.
 * Step `n` corresponds to the renderer's cursor after `n` advances, so the two never disagree.
 */

import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import {
  dropWhileRight,
  filterMap,
  groupWhile,
  last as lastItem,
  maximum,
} from "#core/list.ts";
import type { Hands, Hand as HandType } from "#state/score/hand.ts";
import * as Hand from "#state/score/hand.ts";
import type { KeySignature as KeySignatureType } from "#state/score/keySignature.ts";
import * as KeySignature from "#state/score/keySignature.ts";
import type { TimeSignature } from "#state/score/measure.ts";
import * as Measure from "#state/score/measure.ts";
import type {
  Articulation,
  Clef,
  NoteValue,
  Ornament,
  Spelling,
} from "#state/score/notation.ts";
import * as Notation from "#state/score/notation.ts";

/**
 * A moment in the score. `measureIndex` is the position of its measure in the score as written, from 0,
 * and `measureNumber` the number printed for that measure.
 * Positions and lengths are in whole notes: `timestamp` is where the step
 * begins, `measureStart` where its measure begins, and `beatLength` the length of one beat in that
 * measure's time signature. `keySignature`, `timeSignature`, and `clefs` are those in effect at the step.
 * `notes` are the notes that begin or are held over here, and `rests` the rests that begin here, at most one per hand.
 * `marksTempoChange` is true when words that change the tempo without naming a speed, such as rit. or a tempo, are written at the step.
 * A change to a named speed shows in `bpm` instead.
 * `marksDynamic` is true when a dynamic that sets a new loudness, such as p or mf, or a crescendo begins at the step.
 */
export type Step = Readonly<{
  index: number;
  measureIndex: number;
  measureNumber: number;
  timestamp: number;
  measureStart: number;
  beatLength: number;
  bpm: number;
  keySignature: KeySignatureType;
  timeSignature: TimeSignature;
  clefs: Clefs;
  notes: readonly Note[];
  rests: readonly Rest[];
  marksTempoChange: boolean;
  marksDynamic: boolean;
}>;

/** The clefs on the piano's upper and lower staves. */
export type Clefs = Readonly<{
  upper: Clef;
  lower: Clef;
}>;

/**
 * A note as played and as written. `durationWholeNotes` is how long it sounds, including any notes tied to it.
 * `spelling` is the written pitch, `voice` the MusicXML voice number, and `value` and `dots` the printed note type.
 * `tuplet` is the number of notes in the tuplet the note belongs to, such as 3 for a triplet.
 * `octaveShift` is the number of octaves an octave sign moves the printed note away from the sounding pitch `midi`:
 * 1 under an 8va sign, -1 under an 8vb sign, and 0 when no sign applies.
 * `isSpread` is true when the note belongs to a chord marked to be played quickly from the bottom up.
 * `tremolo` is the tremolo written on the note, if any.
 */
export type Note = Readonly<{
  midi: number;
  hand: HandType;
  durationWholeNotes: number;
  tiedFromPrevious: boolean;
  spelling: Spelling;
  voice: number;
  value: NoteValue;
  dots: number;
  tuplet: number | undefined;
  articulations: readonly Articulation[];
  ornament: Ornament | undefined;
  octaveShift: number;
  isSpread: boolean;
  tremolo: Tremolo | undefined;
}>;

/** A tremolo: on one note, which is repeated quickly, or between two notes, which alternate quickly. */
export type Tremolo = "Repeated" | "Alternating";

/** A printed rest in one hand. `wholeMeasure` is true when it fills its whole measure. */
export type Rest = Readonly<{
  hand: HandType;
  durationWholeNotes: number;
  value: NoteValue;
  dots: number;
  wholeMeasure: boolean;
}>;

/** The notes of a step that the chosen hands play. */
export function notesFor(hands: Hands, step: Step): readonly Note[] {
  return step.notes.filter((note) => Hand.includes(hands, note.hand));
}

/**
 * The keys the user must press at a step: notes of the chosen hands that are struck here
 * rather than held over from an earlier step.
 */
export function requiredMidis(hands: Hands, step: Step): readonly number[] {
  return notesFor(hands, step)
    .filter((note) => !note.tiedFromPrevious)
    .map((note) => note.midi);
}

/**
 * The steps of a section, given as an inclusive range of measure numbers, played once as one continuous stretch.
 *
 * Repeats make a measure's steps occur more than once in the list.
 * The steps in the range are split into runs of consecutive indices, since a break in the indices means the performance left the range and came back.
 * One run is kept: the one that reaches the furthest measure number in the range, then the one covering the most distinct measures, then the earliest.
 * A kept run that ends with the end of the piece is played to its end.
 * Otherwise the performance leaves the section, and the run ends after the last time it plays the furthest measure.
 * So a section inside a repeated passage is played once, a section containing a whole repeated passage follows the repeat,
 * and a section that starts before the endings of a repeat skips the first ending.
 */
export function inSectionOnce(
  first: number,
  last: number,
  steps: readonly Step[],
): readonly Step[] {
  const inRange = steps.filter(
    (step) => step.measureNumber >= first && step.measureNumber <= last,
  );
  const furthest = maximum(inRange.map((step) => step.measureNumber)) ?? 0;
  const keptRun =
    sortBy(
      (run) => runRank(furthest, run),
      runsOfConsecutiveIndices(inRange),
    )[0] ?? [];
  return endAtFurthest(
    furthest,
    maximum(steps.map((step) => step.index)),
    keptRun,
  );
}

function runsOfConsecutiveIndices(steps: readonly Step[]): Step[][] {
  return groupWhile(
    (before, after) => after.index === before.index + 1,
    steps,
  ).map(([firstStep, others]) => [firstStep, ...others]);
}

function endAtFurthest(
  furthest: number,
  lastIndexOfPiece: number | undefined,
  run: readonly Step[],
): readonly Step[] {
  if (lastItem(run)?.index === lastIndexOfPiece) return run;
  return dropWhileRight((step) => step.measureNumber !== furthest, run);
}

function runRank(
  furthest: number,
  run: readonly Step[],
): readonly [number, number] {
  return [
    run.some((step) => step.measureNumber === furthest) ? 0 : 1,
    -new Set(run.map((step) => step.measureNumber)).size,
  ];
}

/** Decodes a field that may be missing, null, or a value this app does not know, as `undefined` in each case. */
function optionalField<T>(
  name: string,
  valueDecoder: D.Decoder<T>,
): D.Decoder<T | undefined> {
  return D.oneOf<T | undefined>([
    D.field(name, D.nullable(valueDecoder)),
    D.succeed(undefined),
  ]);
}

function withDefault<T>(fallback: T, valueDecoder: D.Decoder<T>): D.Decoder<T> {
  return D.oneOf([valueDecoder, D.succeed(fallback)]);
}

/** Decodes a list, dropping the items this app does not know. */
function knownOnly<T>(itemDecoder: D.Decoder<T>): D.Decoder<T[]> {
  return D.map<(T | undefined)[], T[]>(
    (items) => filterMap<T | undefined, T>((item) => item, items),
    D.list(D.maybe(itemDecoder)),
  );
}

const clefsDecoder: D.Decoder<Clefs> = D.combine<Clefs>({
  upper: D.field("upper", Notation.clefDecoder),
  lower: D.field("lower", Notation.clefDecoder),
});

const tremoloDecoder: D.Decoder<Tremolo> = D.andThen(
  (text: string): D.Decoder<Tremolo> => {
    switch (text) {
      case "repeated":
        return D.succeed("Repeated");
      case "alternating":
        return D.succeed("Alternating");
      default:
        return D.fail(`Unknown tremolo: ${text}`);
    }
  },
  D.string,
);

const noteDecoder: D.Decoder<Note> = D.combine<Note>({
  midi: D.field("midi", D.int),
  hand: D.field("hand", Hand.decoder),
  durationWholeNotes: D.field("duration", D.float),
  tiedFromPrevious: D.field("tiedFromPrevious", D.bool),
  spelling: D.field("spelling", Notation.spellingDecoder),
  voice: D.field("voice", D.int),
  value: D.field("value", Notation.noteValueDecoder),
  dots: D.field("dots", D.int),
  tuplet: optionalField("tuplet", D.int),
  articulations: D.field(
    "articulations",
    knownOnly(Notation.articulationDecoder),
  ),
  ornament: optionalField("ornament", Notation.ornamentDecoder),
  octaveShift: withDefault(0, D.field("octaveShift", D.int)),
  isSpread: withDefault(false, D.field("isSpread", D.bool)),
  tremolo: optionalField("tremolo", tremoloDecoder),
});

const restDecoder: D.Decoder<Rest> = D.combine<Rest>({
  hand: D.field("hand", Hand.decoder),
  durationWholeNotes: D.field("durationWholeNotes", D.float),
  value: D.field("value", Notation.noteValueDecoder),
  dots: D.field("dots", D.int),
  wholeMeasure: D.field("wholeMeasure", D.bool),
});

const decoder: D.Decoder<Step> = D.combine<Step>({
  index: D.field("index", D.int),
  measureIndex: D.field("measureIndex", D.int),
  measureNumber: D.field("measureNumber", D.int),
  timestamp: D.field("timestamp", D.float),
  measureStart: D.field("measureStart", D.float),
  beatLength: D.field("beatLength", D.float),
  bpm: D.field("bpm", D.float),
  keySignature: D.field("keySignature", KeySignature.decoder),
  timeSignature: D.field("timeSignature", Measure.timeSignatureDecoder),
  clefs: D.field("clefs", clefsDecoder),
  notes: D.field("notes", D.list(noteDecoder)),
  rests: D.field("rests", D.list(restDecoder)),
  marksTempoChange: withDefault(false, D.field("marksTempoChange", D.bool)),
  marksDynamic: withDefault(false, D.field("marksDynamic", D.bool)),
});

export const listDecoder: D.Decoder<readonly Step[]> = D.list(decoder);
