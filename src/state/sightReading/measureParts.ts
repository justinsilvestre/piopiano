/**
 * The parts of a piece's measures, each measured once for each version of its music that some candidate needs, and kept for the candidates that share the measure.
 * A version is the music as written or as some adaptations leave it. A measure that opens a candidate has a part of its own
 * when notes are tied in at its first step, since they count as struck in an excerpt that starts there.
 * The music of the candidates that begin at one measure is measured in one pass, so that a longer candidate carries on from a shorter one.
 */
import { range } from "#core/basics.ts";
import { sum } from "#core/list.ts";
import type { Step } from "#state/score/step.ts";
import * as AdaptationCode from "#state/sightReading/adaptationCode.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as Part from "#state/sightReading/part.ts";
import * as Reworking from "#state/sightReading/reworking.ts";
import * as TopVoice from "#state/sightReading/topVoice.ts";

export type MeasureParts = Store;

/**
 * The written steps of each measure, the right hand's top line through the whole piece once it is needed, with the line sounding into each measure,
 * the top line followed afresh from a candidate's first measure until it agrees with the line through the whole piece, by that first measure,
 * the parts by position, version, and the first measure they are followed from (or `inThePiece` when they carry on from the whole piece),
 * the music measured so far for each version, and as the piece has it, from the latest start, and how many notes the parts took.
 * A part is kept under the key `${position},${version},${first measure}`.
 */
type Store = Readonly<{
  written: readonly (readonly Step[])[];
  topVoice: readonly (readonly [readonly Step[], TopVoice.Line])[] | undefined;
  freshLines: ReadonlyMap<number, readonly (readonly Step[])[]>;
  parts: ReadonlyMap<string, Part.Part | undefined>;
  runs: ReadonlyMap<number, Run>;
  notesMeasured: number;
}>;

/**
 * A copy of a store that the functions of this module change while they work, so that the store they were given stays as it was.
 */
type Working = {
  written: readonly (readonly Step[])[];
  topVoice: readonly (readonly [readonly Step[], TopVoice.Line])[] | undefined;
  freshLines: Map<number, readonly (readonly Step[])[]>;
  parts: Map<string, Part.Part | undefined>;
  runs: Map<number, Run>;
  notesMeasured: number;
};

/** The music of one version measured from the measure at `first` through the one at `through`, or nothing when a measure of it cannot be made. */
type Run = Readonly<{
  first: number;
  through: number;
  measured: Measured.Measured | undefined;
}>;

/** Parts to be measured from the steps of each measure, by its position in the score. */
export function init(written: readonly (readonly Step[])[]): MeasureParts {
  return {
    written,
    topVoice: undefined,
    freshLines: new Map(),
    parts: new Map(),
    runs: new Map(),
    notesMeasured: 0,
  };
}

function copyOf(store: Store): Working {
  return {
    ...store,
    freshLines: new Map(store.freshLines),
    parts: new Map(store.parts),
    runs: new Map(store.runs),
  };
}

/** The steps of the measure at a position, as written. */
export function stepsAt(
  position: number,
  store: MeasureParts,
): readonly Step[] {
  return store.written[position] ?? [];
}

/** How many notes have been looked at so far in measuring parts, which tells how much work they took. */
export function notesMeasured(store: MeasureParts): number {
  return store.notesMeasured;
}

/** Lets go of the parts of the measures before a position, which no later candidate needs. */
export function forgetBefore(
  position: number,
  store: MeasureParts,
): MeasureParts {
  return {
    ...store,
    parts: new Map(
      [...store.parts].filter(([key]) => positionOfKey(key) >= position),
    ),
    freshLines: new Map([...store.freshLines].filter(([at]) => at >= position)),
  };
}

function positionOfKey(key: string): number {
  return Number(key.slice(0, key.indexOf(",")));
}

/**
 * The music of the measures from the first position to the last, the first opening the run, measured as the adaptations leave it;
 * or nothing when a measure has no steps or an adaptation cannot be made to it.
 * Keeping the top voice follows the right hand's notes from measure to measure, so after the first measure it carries on from the measures before, as in the whole piece.
 */
export function measured(
  adaptations: readonly Adaptation[],
  first: number,
  last: number,
  given: MeasureParts,
): readonly [Measured.Measured | undefined, MeasureParts] {
  const store = copyOf(given);
  if (hasAdaptation("TopVoiceOnly", adaptations)) withTopVoice(store);
  return measureRun(
    [AdaptationCode.fromAdaptations(adaptations), adaptations],
    first,
    last,
    store,
  );
}

/**
 * The music of the measures from the first position to the last as the piece has it, with the notes tied into the first measure held rather than struck;
 * or nothing when a measure has no steps.
 */
export function measuredAsWritten(
  first: number,
  last: number,
  store: MeasureParts,
): readonly [Measured.Measured | undefined, MeasureParts] {
  return opensTiedIn(first, store)
    ? measureRun([asWrittenCode, []], first, last, copyOf(store))
    : measured([], first, last, store);
}

/** The code under which runs of the music as the piece has it are kept. Adaptations always have a code of 0 or more. */
const asWrittenCode = -1;

/** The position that stands for no first measure, for parts that are the same as in the whole piece. */
const inThePiece = -1;

function hasAdaptation(
  kind: Adaptation["kind"],
  adaptations: readonly Adaptation[],
): boolean {
  return adaptations.some((adaptation) => adaptation.kind === kind);
}

/**
 * Measures a version, given by its code and adaptations, from the measure at `first` through the one at `last`,
 * carrying on from the run of that version measured last when it starts at the same measure.
 */
function measureRun(
  [code, adaptations]: readonly [number, readonly Adaptation[]],
  first: number,
  last: number,
  store: Working,
): readonly [Measured.Measured | undefined, MeasureParts] {
  const opening = code === asWrittenCode ? inThePiece : first;
  const earlier = store.runs.get(code);
  const from: Run =
    earlier !== undefined && earlier.first === first && earlier.through <= last
      ? earlier
      : { first, through: first - 1, measured: Measured.start };
  let result = from.measured;
  for (const position of range(from.through + 1, last))
    result = addPart(adaptations, opening, position, result, store);
  store.runs.set(code, { first, through: last, measured: result });
  return [result, store];
}

function addPart(
  adaptations: readonly Adaptation[],
  opening: number,
  position: number,
  found: Measured.Measured | undefined,
  store: Working,
): Measured.Measured | undefined {
  if (found === undefined) return undefined;
  const part = partAt(adaptations, opening, position, store);
  return part === undefined ? undefined : Measured.add(part, found);
}

/**
 * The part of a measure as the adaptations leave it, in a candidate opening at the given position, or as in the whole piece at `inThePiece`. The adaptations that rework single steps are left out
 * where they would change nothing, so that the part of the version they leave the same is used.
 */
function partAt(
  adaptations: readonly Adaptation[],
  opening: number,
  position: number,
  store: Working,
): Part.Part | undefined {
  const base = adaptations.filter(
    (adaptation) =>
      adaptation.kind === "TopVoiceOnly" || adaptation.kind === "Augmented",
  );
  if (base.length === adaptations.length)
    return storedPart(base, opening, position, store);
  const basePart = partAt(base, opening, position, store);
  if (basePart === undefined) return undefined;
  const effective = [
    ...base,
    ...adaptations.filter((adaptation) => changes(basePart, adaptation)),
  ];
  return effective.length === base.length
    ? basePart
    : storedPart(effective, opening, position, store);
}

/** Whether a reworking of single steps changes a measure, judged from its part before the reworking. */
function changes(part: Part.Part, adaptation: Adaptation): boolean {
  switch (adaptation.kind) {
    case "OrnamentsRemoved":
      return part.removals.hasOrnaments;
    case "ThinnedChords":
      return part.removals.hasThickChords;
    case "OctaveShift":
      return adaptation.hand === "RightHand"
        ? part.right.range !== undefined
        : part.left.range !== undefined;
    default:
      return false;
  }
}

function storedPart(
  adaptations: readonly Adaptation[],
  opening: number,
  position: number,
  store: Working,
): Part.Part | undefined {
  const [versionFirst, versionSteps_] = versionSteps(
    adaptations,
    opening,
    position,
    store,
  );
  const key = `${position},${AdaptationCode.fromAdaptations(adaptations)},${versionFirst}`;
  if (store.parts.has(key)) return store.parts.get(key);
  const reworked =
    versionSteps_ === undefined
      ? undefined
      : Reworking.stepsAfter(adaptations, versionSteps_);
  const part = reworked === undefined ? undefined : Part.ofSteps(reworked);
  store.parts.set(key, part);
  store.notesMeasured +=
    reworked === undefined ? 0 : sum(reworked.map((step) => step.notes.length));
  return part;
}

/**
 * The steps of a measure before the reworkings of single steps, with the first measure they are followed from, or `inThePiece` when they are the same in any candidate.
 * The first measure of a candidate has its tied notes counted as struck, and the top line is followed afresh from it.
 */
function versionSteps(
  adaptations: readonly Adaptation[],
  opening: number,
  position: number,
  store: Working,
): readonly [number, readonly Step[] | undefined] {
  if (hasAdaptation("TopVoiceOnly", adaptations)) {
    const fresh = freshLineFrom(opening, store);
    const steps = fresh[Math.max(0, position - opening)];
    return steps !== undefined
      ? [opening, steps]
      : [inThePiece, store.topVoice?.[position]?.[0]];
  }
  if (position === opening && opensTiedIn(position, store)) {
    const written = store.written[position];
    return [opening, written === undefined ? undefined : untieFirst(written)];
  }
  return [inThePiece, store.written[position]];
}

function opensTiedIn(position: number, store: Store): boolean {
  return (
    store.written[position]?.[0]?.notes.some((note) => note.tiedFromPrevious) ??
    false
  );
}

/** The right hand's top line followed afresh from a measure, its tied notes counted as struck, measure by measure until it agrees with the line through the whole piece. */
function freshLineFrom(
  first: number,
  store: Working,
): readonly (readonly Step[])[] {
  const known = store.freshLines.get(first);
  if (known !== undefined) return known;
  const opening = store.written[first];
  const found = followFresh(
    first + 1,
    TopVoice.follow(
      opening === undefined ? [] : untieFirst(opening),
      TopVoice.fresh,
    ),
    store,
  );
  store.freshLines.set(first, found);
  return found;
}

function followFresh(
  position: number,
  [firstSteps, firstLine]: readonly [readonly Step[], TopVoice.Line],
  store: Store,
): (readonly Step[])[] {
  const followed: (readonly Step[])[] = [];
  let steps = firstSteps;
  let line = firstLine;
  for (let at = position; ; at++) {
    followed.push(steps);
    const next = store.written[at];
    const whole = store.topVoice?.[at];
    if (next === undefined || whole === undefined) return followed;
    if (
      next.length === 0 ||
      TopVoice.agrees(next[0]?.timestamp ?? 0, line, whole[1])
    )
      return followed;
    [steps, line] = TopVoice.follow(next, line);
  }
}

/** Works out the right hand's top line through the whole piece, once. */
function withTopVoice(store: Working): void {
  if (store.topVoice === undefined) store.topVoice = topVoiceOf(store.written);
}

/** Each measure's steps with only the right hand's top line, followed from the start of the piece, with the line sounding into the measure. */
function topVoiceOf(
  written: readonly (readonly Step[])[],
): (readonly [readonly Step[], TopVoice.Line])[] {
  const measures: (readonly [readonly Step[], TopVoice.Line])[] = [];
  let line: TopVoice.Line = TopVoice.fresh;
  for (const steps of written) {
    const [followed, after] = TopVoice.follow(steps, line);
    measures.push([followed, line]);
    line = after;
  }
  return measures;
}

function untieFirst(steps: readonly Step[]): Step[] {
  const [first, ...rest] = steps;
  if (first === undefined) return [];
  return [
    {
      ...first,
      notes: first.notes.map((note) => ({ ...note, tiedFromPrevious: false })),
    },
    ...rest,
  ];
}
