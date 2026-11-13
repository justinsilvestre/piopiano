/** One entry in the library: a MusicXML score and the user's metadata for it. */

import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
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
export const decoder: D.Decoder<Piece> = D.combine<Piece>({
  id: D.field("id", D.string),
  title: D.field("title", D.string),
  composer: D.field("composer", D.string),
  arranger: withDefault("", D.field("arranger", D.string)),
  genre: D.maybe(D.field("genre", Genre.decoder)),
  period: D.maybe(D.field("period", Period.decoder)),
  fileName: D.field("fileName", D.string),
  musicXml: D.field("musicXml", D.string),
  chosenKey: D.maybe(D.field("chosenKey", Key.chosenDecoder)),
  filledByAssistant: withDefault<readonly Detail.Filled[]>(
    [],
    D.field("filledByAssistant", D.list(Detail.decoder)),
  ),
  addedAt: D.field("addedAt", D.int),
  lastOpenedAt: D.field("lastOpenedAt", D.int),
  edition: D.succeed(undefined),
});

function withDefault<A>(fallback: A, field: D.Decoder<A>): D.Decoder<A> {
  return D.oneOf([field, D.succeed(fallback)]);
}
