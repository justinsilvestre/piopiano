/** Reading the built-in pieces and the files shipped with them. */
import type * as Piece from "#state/library/piece.ts";
import type * as PieceGrade from "#state/sightReading/pieceGrade.ts";

export type BuiltInEffects = {
  /** Reads the files that list the built-in pieces. */
  listBuiltIns(): Promise<BuiltInListing>;
  /** Reads the built-in pieces' exercise index, as shipped. */
  readBuiltInIndex(): Promise<unknown>;
  /** Reads the MusicXML of a built-in piece's file. */
  loadBuiltIn(file: string): Promise<string>;
};

/** The built-in pieces' manifest and collections as shipped, and their grades, or `undefined` when those cannot be read. */
export type BuiltInListing = Readonly<{
  entries: unknown;
  collections: unknown;
  grades: unknown;
}>;

/**
 * The grades of the built-in pieces as shipped, by piece id, with the version of the analyser that worked them out.
 * A piece listed with no grade has no candidate excerpts.
 */
export type ShippedGrades = Readonly<{
  analyserVersion: number;
  grades: ReadonlyMap<string, PieceGrade.PieceGrade | undefined>;
}>;

export type BuiltInEffect =
  | Readonly<{ type: "listBuiltIns" }>
  | Readonly<{ type: "readBuiltInIndex" }>
  | Readonly<{ type: "loadBuiltIn"; pieceId: string; file: string }>;

/** Reads the entries of the built-in pieces. */
export const listBuiltIns = () =>
  ({ type: "listBuiltIns" }) as const satisfies BuiltInEffect;

/** Reads the exercise index of the built-in pieces. */
export const readBuiltInIndex = () =>
  ({ type: "readBuiltInIndex" }) as const satisfies BuiltInEffect;

/** Reads the MusicXML of a built-in piece, so that it can be shown. */
export const loadBuiltIn = (edition: Piece.Edition, pieceId: string) =>
  ({
    type: "loadBuiltIn",
    pieceId,
    file: edition.file,
  }) as const satisfies BuiltInEffect;
