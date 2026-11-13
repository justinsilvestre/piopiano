/**
 * The candidate excerpts that exercises are chosen from, by the level they fit.
 * Each entry holds the patterns it contains once fitted to its level as a `PatternSet`,
 * so that the entries of a level with a given pattern are found by a test of one bit.
 */
import * as D from "#core/decode.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import * as Level from "#state/sightReading/level.ts";
import type { PatternSet } from "#state/sightReading/patternSet.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";

/**
 * The entries of each level, by level.
 */
export type ExerciseIndex = ReadonlyMap<number, readonly Entry[]>;

/**
 * An excerpt fitted to one level: its piece, its measures, the tempo written at its start, the adaptations that fit it, and the patterns it then contains.
 * `isAlternative` marks a further way of fitting the excerpt, such as a transposition into a key the level adds, after the preferred one.
 */
export type Entry = Readonly<{
  pieceId: string;
  firstMeasure: number;
  lastMeasure: number;
  tempoBpm: number;
  adaptations: readonly Adaptation[];
  patterns: PatternSet;
  isAlternative: boolean;
}>;

export const empty: ExerciseIndex = new Map();

export function fromPieces(
  pieces: readonly PieceIndex.PieceIndex[],
): ExerciseIndex {
  return new Map(
    Level.all.map(
      (level) =>
        [level, pieces.flatMap((piece) => entriesAt(level, piece))] as const,
    ),
  );
}

function entriesAt(level: number, pieceIndex: PieceIndex.PieceIndex): Entry[] {
  return pieceIndex.excerpts.flatMap((excerpt) =>
    excerpt.fits
      .filter((fit) => fit.level === level)
      .map((fit, position) => ({
        pieceId: pieceIndex.pieceId,
        firstMeasure: excerpt.firstMeasure,
        lastMeasure: excerpt.lastMeasure,
        tempoBpm: excerpt.tempoBpm,
        adaptations: fit.adaptations,
        patterns: fit.patterns,
        isAlternative: position > 0,
      })),
  );
}

/**
 * The entries of both indexes, those of the first before those of the second. Joining takes time in proportion to the size of the first.
 */
export function union(
  first: ExerciseIndex,
  second: ExerciseIndex,
): ExerciseIndex {
  const joined = new Map(first);
  for (const [level, seconds] of second) {
    const firsts = first.get(level);
    joined.set(level, firsts === undefined ? seconds : firsts.concat(seconds));
  }
  return joined;
}

/**
 * The entries that fit a level.
 */
export function atLevel(
  level: number,
  byLevel: ExerciseIndex,
): readonly Entry[] {
  return byLevel.get(level) ?? [];
}

// THE BUILT-IN PIECES' INDEX

/**
 * The index of the built-in pieces as shipped, with the version of the analyser that made it.
 */
export type Shipped = Readonly<{
  analyserVersion: number;
  index: ExerciseIndex;
}>;

/**
 * Reads `{ analyserVersion, pieces }`, where each piece is a pair of its id and its excerpts as `PieceIndex` writes them.
 */
export const shippedDecoder: D.Decoder<Shipped> = D.andThen(
  (analyserVersion: number) =>
    D.map(
      (pieces: PieceIndex.PieceIndex[]): Shipped => ({
        analyserVersion,
        index: fromPieces(pieces),
      }),
      D.field("pieces", D.list(shippedPieceDecoder(analyserVersion))),
    ),
  D.field("analyserVersion", D.int),
);

function shippedPieceDecoder(
  analyserVersion: number,
): D.Decoder<PieceIndex.PieceIndex> {
  return D.map(
    ({
      pieceId,
      excerpts,
    }: Readonly<{ pieceId: string; excerpts: PieceIndex.Excerpt[] }>) => ({
      pieceId,
      analyserVersion,
      grade: undefined,
      excerpts,
    }),
    D.combine({
      pieceId: D.index(0, D.string),
      excerpts: D.index(1, D.list(PieceIndex.excerptDecoder)),
    }),
  );
}
