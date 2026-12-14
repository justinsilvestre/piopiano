/** One entry in the library: a MusicXML score and the user's metadata for it. */

import { z } from "zod";
import { sortBy } from "#core/compare.ts";
import type { Json } from "#core/json.ts";
import { maybe } from "#core/schema.ts";
import type { Posix } from "#core/time.ts";
import * as Detail from "#state/library/detail.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import * as Key from "#state/score/key.ts";

/**
 * `filledByAssistant` lists the details the assistant filled in that the user has not yet reviewed.
 * `edition` is present only for a built-in piece, which ships with the app rather than being added by the user.
 */
export type Piece = Readonly<{
  id: string;
  title: string;
  composer: string;
  arranger: string;
  genre: Genre.Genre | undefined;
  period: Period.Period | undefined;
  fileName: string;
  musicXml: string;
  chosenKey: Key.ChosenKey | undefined;
  filledByAssistant: readonly Detail.Filled[];
  addedAt: Posix;
  lastOpenedAt: Posix;
  edition: Edition | undefined;
}>;

/** Where a built-in piece's edition comes from: its file shipped with the app, its license, and the address of its source. */
export type Edition = Readonly<{
  file: string;
  license: string;
  source: string;
}>;

export function isBuiltIn(piece: Piece): boolean {
  return piece.edition !== undefined;
}

/** Whether the user has opened the piece since adding it. A piece is stored as opened when it is added, so that it lists among the recently opened. */
export function wasOpened(piece: Piece): boolean {
  return piece.lastOpenedAt > piece.addedAt;
}

/** The details the user can edit. */
export type Details = Readonly<{
  title: string;
  composer: string;
  arranger: string;
  genre: Genre.Genre | undefined;
  period: Period.Period | undefined;
}>;

/** Applies details the user has reviewed. Only a classical piece, or one without a genre, keeps a period. */
export function setDetails(details: Details, piece: Piece): Piece {
  return {
    ...piece,
    title: details.title.trim(),
    composer: details.composer.trim(),
    arranger: details.arranger.trim(),
    genre: details.genre,
    period:
      details.genre === undefined || details.genre === "Classical"
        ? details.period
        : undefined,
    filledByAssistant: [],
  };
}

/** Whether a search string appears in the title, composer, or arranger, ignoring case. */
export function matches(query: string, piece: Piece): boolean {
  const needle = query.trim().toLowerCase();
  return (
    needle === "" ||
    [piece.title, piece.composer, piece.arranger]
      .join(" ")
      .toLowerCase()
      .includes(needle)
  );
}

/** Whether a piece has the chosen genre and period, where `undefined` stands for any. */
export function inCategory(
  genre: Genre.Genre | undefined,
  period: Period.Period | undefined,
  piece: Piece,
): boolean {
  return (
    (genre === undefined || genre === piece.genre) &&
    (period === undefined || period === piece.period)
  );
}

export function sortByRecency(pieces: readonly Piece[]): Piece[] {
  return sortBy((piece) => -piece.lastOpenedAt, pieces);
}

/** Encodes a piece added by the user, leaving out the details it does not have. */
export function encode(piece: Piece): Json {
  return {
    id: piece.id,
    title: piece.title,
    composer: piece.composer,
    arranger: piece.arranger,
    fileName: piece.fileName,
    musicXml: piece.musicXml,
    filledByAssistant: piece.filledByAssistant.map((filled) =>
      Detail.encode(filled),
    ),
    addedAt: piece.addedAt,
    lastOpenedAt: piece.lastOpenedAt,
    ...(piece.genre === undefined ? {} : { genre: Genre.encode(piece.genre) }),
    ...(piece.period === undefined
      ? {}
      : { period: Period.encode(piece.period) }),
    ...(piece.chosenKey === undefined
      ? {}
      : { chosenKey: Key.encodeChosen(piece.chosenKey) }),
  };
}

/**
 * Decodes a piece. A piece stored before these details existed has no arranger, genre, period,
 * or chosen key, and nothing filled in by the assistant.
 */
export const schema = z
  .object({
    id: z.string(),
    title: z.string(),
    composer: z.string(),
    arranger: z.string().catch(""),
    genre: maybe(Genre.schema),
    period: maybe(Period.schema),
    fileName: z.string(),
    musicXml: z.string(),
    chosenKey: maybe(Key.chosenSchema),
    filledByAssistant: z.array(Detail.schema).catch([]),
    addedAt: z.int(),
    lastOpenedAt: z.int(),
  })
  .transform((piece): Piece => ({ ...piece, edition: undefined }));
