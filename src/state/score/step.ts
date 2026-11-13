/**
 * The step model of a score: the sequence of moments at which notes begin, in performance order.
 * Step `n` corresponds to the renderer's cursor after `n` advances, so the two never disagree.
 */

import { z } from "zod";
import { sortBy } from "#core/compare.ts";
import {
  dropWhileRight,
  filterMap,
  groupWhile,
  last as lastItem,
  maximum,
} from "#core/list.ts";
import { float, lookup, maybe, nullable } from "#core/schema.ts";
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

/** Reads a field that may be missing, null, or a value this app does not know, as `undefined` in each case. */
function optional<T>(valueSchema: z.ZodType<T>) {
  return maybe(nullable(valueSchema));
}

/** Reads a list, dropping the items this app does not know. */
function knownOnly<T>(itemSchema: z.ZodType<T>) {
  return z
    .array(maybe(itemSchema))
    .transform((items) => filterMap<T | undefined, T>((item) => item, items));
}

const clefsSchema = z.object({
  upper: Notation.clefSchema,
  lower: Notation.clefSchema,
}) satisfies z.ZodType<Clefs>;

const tremoloSchema = lookup({
  repeated: "Repeated",
  alternating: "Alternating",
}) satisfies z.ZodType<Tremolo>;

const noteSchema = z
  .object({
    midi: z.int(),
    hand: Hand.schema,
    duration: float,
    tiedFromPrevious: z.boolean(),
    spelling: Notation.spellingSchema,
    voice: z.int(),
    value: Notation.noteValueSchema,
    dots: z.int(),
    tuplet: optional(z.int()),
    articulations: knownOnly(Notation.articulationSchema),
    ornament: optional(Notation.ornamentSchema),
    octaveShift: z.int().catch(0),
    isSpread: z.boolean().catch(false),
    tremolo: optional(tremoloSchema),
  })
  .transform(
    ({ duration, ...note }): Note => ({
      ...note,
      durationWholeNotes: duration,
    }),
  );

const restSchema = z.object({
  hand: Hand.schema,
  durationWholeNotes: float,
  value: Notation.noteValueSchema,
  dots: z.int(),
  wholeMeasure: z.boolean(),
}) satisfies z.ZodType<Rest>;

const schema = z.object({
  index: z.int(),
  measureIndex: z.int(),
  measureNumber: z.int(),
  timestamp: float,
  measureStart: float,
  beatLength: float,
  bpm: float,
  keySignature: KeySignature.schema,
  timeSignature: Measure.timeSignatureSchema,
  clefs: clefsSchema,
  notes: z.array(noteSchema),
  rests: z.array(restSchema),
  marksTempoChange: z.boolean().catch(false),
  marksDynamic: z.boolean().catch(false),
}) satisfies z.ZodType<Step>;

export const listSchema = z.array(schema);
