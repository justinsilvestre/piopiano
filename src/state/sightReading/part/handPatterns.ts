import { map2, maximum, minimum } from "#core/list.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Clef, NoteValue } from "#state/score/notation.ts";
import type { Note, Rest, Step } from "#state/score/step.ts";
import * as Detect from "#state/sightReading/detect.ts";
import * as DetectDoubleNotes from "#state/sightReading/detectDoubleNotes.ts";
import * as DetectPitch from "#state/sightReading/detectPitch.ts";
import * as DetectRhythm from "#state/sightReading/detectRhythm.ts";
import * as EighthRuns from "#state/sightReading/part/eighthRuns.ts";
import * as Pitches from "#state/sightReading/part/pitches.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/** What finding the patterns needs from one hand's part of one measure, for the patterns that look at a hand's strikes one after another. */

/** A step at which the hand strikes notes, with the notes it strikes there. */
export type Strike = readonly [Step, readonly Note[]];

/**
 * `pairsInside` and `restsBefore` follow the order of `dottedPairs` and `afterRests`.
 * `quickDoubles` are the strikes of two notes that a run of double notes can be made of, and `hasPlainTwoNotes` tells that the hand strikes two notes that are not.
 * `tieNeeds` are the pitches of notes tied over from before the measure, or from before any note of the same pitch struck in it,
 * `changesClefInside` tells that the hand's staff changes clef after the first step and the hand strikes at or after the change, and `changesClef` that it changes at all.
 * `firstClef` and `lastClef` number the clefs at the first and last steps, and `eighths` holds the hand's eighth notes and their runs.
 */
export type HandPatterns = Readonly<{
  first: Strike | undefined;
  last: Strike | undefined;
  pairsInside: readonly boolean[];
  leapsInside: boolean;
  tiesInside: boolean;
  tieNeeds: readonly number[];
  struckPitches: Pitches.Pitches;
  restsBefore: readonly (number | undefined)[];
  latestStrike: number | undefined;
  range: readonly [number, number] | undefined;
  quickDoubles: readonly Strike[];
  hasPlainTwoNotes: boolean;
  hasThickChord: boolean;
  changesClefInside: boolean;
  changesClef: boolean;
  strikes: boolean;
  firstClef: number;
  lastClef: number;
  eighths: EighthRuns.EighthRuns;
}>;

/** The rests of the catalog's patterns that cover the notes after some rests, in catalog order. */
const afterRests: readonly ((rest: Rest) => boolean)[] =
  Pattern.catalog.flatMap((pattern) => {
    const detector = Pattern.detectorFor(pattern.id);
    return detector.kind === "AfterRests" ? [detector.value] : [];
  });

/** The pairs of note values of the catalog's patterns for a dotted note and a shorter one, in catalog order. */
const dottedPairs: readonly (readonly [NoteValue, NoteValue])[] =
  Pattern.catalog.flatMap((pattern) => {
    const detector = Pattern.detectorFor(pattern.id);
    return detector.kind === "DottedPair"
      ? [[detector.first, detector.second] as const]
      : [];
  });

export function ofSteps(hand: Hand, steps: readonly Step[]): HandPatterns {
  const strikes = Detect.inHandSteps(hand, steps);
  const ties = steps.reduce<Ties>((found, step) => tieStep(hand, step, found), {
    inside: false,
    needs: [],
    struck: new Set(),
  });
  const midis = strikes.flatMap(([, notes]) => notes.map((note) => note.midi));
  const clefChange = earliestClefChange(hand, steps);
  const lastStrikeAt = latestStrikePosition(hand, steps);
  const firstStep = steps[0];
  const lastStep = steps[steps.length - 1];
  return {
    first: strikes[0],
    last: strikes[strikes.length - 1],
    pairsInside: dottedPairs.map(([long, short]) =>
      isAnyPair((first, next) => isPair(long, short, first, next), strikes),
    ),
    leapsInside: isAnyPair(isLeap, strikes),
    tiesInside: ties.inside,
    tieNeeds: ties.needs,
    struckPitches: Pitches.fromList([...ties.struck].sort((a, b) => a - b)),
    restsBefore: afterRests.map((isCounted) =>
      earliestRest(isCounted, hand, steps),
    ),
    latestStrike: maximum(strikes.map(([step]) => step.index)),
    range: rangeOf(midis),
    quickDoubles: strikes.filter(([, notes]) =>
      DetectDoubleNotes.isQuickDouble(notes),
    ),
    hasPlainTwoNotes: strikes.some(
      ([, notes]) =>
        notes.length === 2 && !DetectDoubleNotes.isQuickDouble(notes),
    ),
    hasThickChord: strikes.some(([, notes]) => notes.length >= 3),
    changesClefInside:
      clefChange !== undefined &&
      lastStrikeAt !== undefined &&
      clefChange <= lastStrikeAt,
    changesClef: clefChange !== undefined,
    strikes: lastStrikeAt !== undefined,
    firstClef:
      firstStep === undefined ? 0 : clefNumber(clefOf(hand, firstStep)),
    lastClef: lastStep === undefined ? 0 : clefNumber(clefOf(hand, lastStep)),
    eighths: EighthRuns.ofStrikes(strikes),
  };
}

function rangeOf(
  midis: readonly number[],
): readonly [number, number] | undefined {
  const low = minimum(midis);
  const high = maximum(midis);
  return low === undefined || high === undefined ? undefined : [low, high];
}

function latestStrikePosition(
  hand: Hand,
  steps: readonly Step[],
): number | undefined {
  for (let position = steps.length - 1; position >= 0; position--) {
    if (strikesIn(hand, steps[position] as Step)) return position;
  }
  return undefined;
}

function isPair(
  long: NoteValue,
  short: NoteValue,
  first: Strike,
  next: Strike,
): boolean {
  return DetectRhythm.pairRefs(long, short, first, next).length > 0;
}

function isLeap(previous: Strike, next: Strike): boolean {
  return DetectPitch.leapRefs(previous, next).length > 0;
}

function isAnyPair(
  isFound: (first: Strike, next: Strike) => boolean,
  strikes: readonly Strike[],
): boolean {
  return map2(isFound, strikes, strikes.slice(1)).some((found) => found);
}

type Ties = Readonly<{
  inside: boolean;
  needs: readonly number[];
  struck: ReadonlySet<number>;
}>;

/** Notes a tie continuation at a step, as found inside the measure or as needing a note struck before it, then adds the notes struck there. */
function tieStep(hand: Hand, step: Step, ties: Ties): Ties {
  const notes = step.notes.filter((note) => note.hand === hand);
  const found = notes.filter(
    (note) => note.tiedFromPrevious && ties.struck.has(note.midi),
  );
  const needed = notes.filter(
    (note) => note.tiedFromPrevious && !ties.struck.has(note.midi),
  );
  const struck = new Set(ties.struck);
  for (const note of notes) if (!note.tiedFromPrevious) struck.add(note.midi);
  return {
    inside: ties.inside || found.length > 0,
    needs: [...ties.needs, ...needed.map((note) => note.midi)],
    struck,
  };
}

function earliestRest(
  isCounted: (rest: Rest) => boolean,
  hand: Hand,
  steps: readonly Step[],
): number | undefined {
  return minimum(
    steps
      .filter((step) =>
        step.rests.some(
          (rest) =>
            rest.hand === hand && isCounted(DetectRhythm.asWritten(step, rest)),
        ),
      )
      .map((step) => step.index),
  );
}

function earliestClefChange(
  hand: Hand,
  steps: readonly Step[],
): number | undefined {
  for (let position = 1; position < steps.length; position++) {
    const previous = steps[position - 1] as Step;
    const step = steps[position] as Step;
    if (clefOf(hand, previous) !== clefOf(hand, step)) return position;
  }
  return undefined;
}

function clefNumber(clef: Clef): number {
  switch (clef) {
    case "Treble":
      return 1;
    case "Bass":
      return 2;
    case "OtherClef":
      return 3;
  }
}

function clefOf(hand: Hand, step: Step): Clef {
  return hand === "RightHand" ? step.clefs.upper : step.clefs.lower;
}

function strikesIn(hand: Hand, step: Step): boolean {
  return step.notes.some(
    (note) => note.hand === hand && !note.tiedFromPrevious,
  );
}

/**
 * What the patterns found so far in a run of one hand's measures need: the last strike, which may pair with the next measure's first,
 * the pairs, leaps, and ties found, the pitches struck, the earliest step after each kind of rest, the latest step with a strike, the range struck,
 * the two-note chords, runs of double notes, and thick chords found, the length and last strike of the run of quick double notes under way, the clef changes, and the eighth notes and their runs.
 */
export type Run = Readonly<{
  last: Strike | undefined;
  pairsFound: readonly boolean[];
  leapFound: boolean;
  tieFound: boolean;
  struck: Pitches.Pitches;
  restsBefore: readonly (number | undefined)[];
  latestStrike: number | undefined;
  range: readonly [number, number] | undefined;
  twoNoteChordFound: boolean;
  doubleNotesFound: boolean;
  quickRun: number;
  lastQuick: Strike | undefined;
  thickChordFound: boolean;
  clefs: ClefTally;
  eighths: EighthRuns.Run;
}>;

export const start = {
  last: undefined,
  pairsFound: dottedPairs.map(() => false),
  leapFound: false,
  tieFound: false,
  struck: Pitches.empty,
  restsBefore: afterRests.map(() => undefined),
  latestStrike: undefined,
  range: undefined,
  twoNoteChordFound: false,
  doubleNotesFound: false,
  quickRun: 0,
  lastQuick: undefined,
  thickChordFound: false,
  clefs: { found: false, pending: false, clef: 0 },
  eighths: EighthRuns.start,
} satisfies Run;

/** Adds the hand's part of the next measure to a run. */
export function add(part: HandPatterns, run: Run): Run {
  const across = (isFound: (first: Strike, next: Strike) => boolean) =>
    run.last !== undefined && part.first !== undefined
      ? isFound(run.last, part.first)
      : false;
  const quick = part.quickDoubles.reduce<QuickRun>(addQuick, {
    found: run.twoNoteChordFound,
    doubles: run.doubleNotesFound,
    length: run.quickRun,
    last: run.lastQuick,
  });
  return {
    last: orElse(run.last, part.last),
    pairsFound: pairsFoundAfter(part, run, across),
    leapFound: run.leapFound || part.leapsInside || across(isLeap),
    tieFound:
      run.tieFound ||
      part.tiesInside ||
      part.tieNeeds.some((midi) => Pitches.member(midi, run.struck)),
    struck: Pitches.union(run.struck, part.struckPitches),
    restsBefore: map2(earlier, run.restsBefore, part.restsBefore),
    latestStrike: orElse(run.latestStrike, part.latestStrike),
    range: combineRanges(run.range, part.range),
    twoNoteChordFound: quick.found || part.hasPlainTwoNotes,
    doubleNotesFound: quick.doubles,
    quickRun: quick.length,
    lastQuick: quick.last,
    thickChordFound: run.thickChordFound || part.hasThickChord,
    clefs: clefStep(part, run.clefs),
    eighths: EighthRuns.add(part.eighths, run.eighths),
  };
}

function pairsFoundAfter(
  part: HandPatterns,
  run: Run,
  across: (isFound: (first: Strike, next: Strike) => boolean) => boolean,
): boolean[] {
  const length = Math.min(
    dottedPairs.length,
    run.pairsFound.length,
    part.pairsInside.length,
  );
  const found: boolean[] = [];
  for (let position = 0; position < length; position++) {
    const [long, short] = dottedPairs[position] as readonly [
      NoteValue,
      NoteValue,
    ];
    found.push(
      (run.pairsFound[position] as boolean) ||
        (part.pairsInside[position] as boolean) ||
        across((first, next) => isPair(long, short, first, next)),
    );
  }
  return found;
}

type QuickRun = Readonly<{
  found: boolean;
  doubles: boolean;
  length: number;
  last: Strike | undefined;
}>;

/**
 * Adds a strike of quick double notes to the run of them under way, or ends that run and starts another.
 * A run too short to count leaves its strikes as two-note chords.
 */
function addQuick(quick: QuickRun, strike: Strike): QuickRun {
  if (quick.last === undefined) return { ...quick, length: 1, last: strike };
  if (DetectDoubleNotes.isRightAfter(quick.last, strike)) {
    return { ...quick, length: quick.length + 1, last: strike };
  }
  return {
    found: quick.found || isTooShort(quick.length),
    doubles: quick.doubles || !isTooShort(quick.length),
    length: 1,
    last: strike,
  };
}

function isTooShort(length: number): boolean {
  return length < DetectDoubleNotes.minimumRun;
}

function orElse<T>(
  fallback: T | undefined,
  value: T | undefined,
): T | undefined {
  return value !== undefined ? value : fallback;
}

function earlier(
  a: number | undefined,
  b: number | undefined,
): number | undefined {
  if (a !== undefined && b !== undefined) return Math.min(a, b);
  return b !== undefined ? b : a;
}

function combineRanges(
  a: readonly [number, number] | undefined,
  b: readonly [number, number] | undefined,
): readonly [number, number] | undefined {
  if (a !== undefined && b !== undefined) {
    return [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
  }
  return b !== undefined ? b : a;
}

export function hasLeap(run: Run): boolean {
  return run.leapFound;
}

/** Whether the hand plays a dotted note and the shorter one after it, as the pair of values at the given place in `dottedPairs` says. */
export function hasDottedPair(position: number, run: Run): boolean {
  return run.pairsFound[Math.max(0, position)] ?? false;
}

/** Whether a tie continues a note struck earlier in the measures. */
export function hasTie(run: Run): boolean {
  return run.tieFound;
}

/** Whether the hand strikes after one of its rests of the kind at the given place in `afterRests`. */
export function hasRestBefore(position: number, run: Run): boolean {
  const rest = run.restsBefore[Math.max(0, position)];
  return rest !== undefined && run.latestStrike !== undefined
    ? rest < run.latestStrike
    : false;
}

/** Whether the hand's staff changes clef after the first step, and the hand strikes at or after the change. */
export function hasClefChange(run: Run): boolean {
  return run.clefs.found;
}

/** Whether the hand plays a run of quick double notes, the run under way counting if it is long enough. */
export function hasDoubleNotes(run: Run): boolean {
  return (
    run.doubleNotesFound ||
    (run.lastQuick !== undefined && !isTooShort(run.quickRun))
  );
}

/** Whether the hand strikes two notes together that are not part of a run of double notes. */
export function hasTwoNoteChord(run: Run): boolean {
  return (
    run.twoNoteChordFound ||
    (run.lastQuick !== undefined && isTooShort(run.quickRun))
  );
}

/** Whether the hand plays eighth notes outside runs of four or more. */
export function hasEighthsInPairs(run: Run): boolean {
  return EighthRuns.hasInPairs(run.eighths);
}

/** Whether the hand plays a run of four or more eighth notes. */
export function hasEighthsInFours(run: Run): boolean {
  return EighthRuns.hasInFours(run.eighths);
}

export function hasThickChord(run: Run): boolean {
  return run.thickChordFound;
}

/** The lowest and highest notes the hand strikes in the measures. */
export function struckRange(run: Run): readonly [number, number] | undefined {
  return run.range;
}

/** Whether a clef change has been found, whether the staff has changed clef since the hand last struck, and the clef at the end of the measures so far, or 0 before the first. */
export type ClefTally = Readonly<{
  found: boolean;
  pending: boolean;
  clef: number;
}>;

function clefStep(part: HandPatterns, tally: ClefTally): ClefTally {
  const changesAtStart = tally.clef !== 0 && tally.clef !== part.firstClef;
  return {
    found:
      tally.found ||
      part.changesClefInside ||
      ((tally.pending || changesAtStart) && part.strikes),
    pending: tally.pending || changesAtStart || part.changesClef,
    clef: part.lastClef,
  };
}
