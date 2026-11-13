/**
 * The built-in pieces that ship with the app, and what the user has chosen for each of them.
 *
 * A built-in piece's file is not held in memory: its piece has an empty `musicXml` until it is loaded for opening.
 */
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";
import type { Posix } from "#core/time.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import type { Piece } from "#state/library/piece.ts";
import * as Key from "#state/score/key.ts";

/**
 * One entry of the manifest. `file` is the name of the compressed MusicXML file shipped with the app.
 * An entry may leave out its genre and period.
 */
export type Entry = Readonly<{
  id: string;
  file: string;
  title: string;
  composer: string;
  arranger: string;
  license: string;
  source: string;
  genre: Genre.Genre | undefined;
  period: Period.Period | undefined;
}>;

/** The user's data for a built-in piece, stored under the piece's id. */
export type Choice = Readonly<{
  id: string;
  chosenKey: Key.ChosenKey | undefined;
  lastOpenedAt: Posix;
}>;

/** A built-in piece as a library entry, with the user's choices applied. */
export function toPiece(choices: readonly Choice[], entry: Entry): Piece {
  return withChoice(
    choices.filter((candidate) => candidate.id === entry.id)[0],
    entry,
  );
}

/** Every built-in piece as a library entry, with the user's choices applied. */
export function toPieces(
  choices: readonly Choice[],
  entries: readonly Entry[],
): Piece[] {
  const choicesById = new Map(choices.map((choice) => [choice.id, choice]));
  return entries.map((entry) => withChoice(choicesById.get(entry.id), entry));
}

function withChoice(choice: Choice | undefined, entry: Entry): Piece {
  return {
    id: entry.id,
    title: entry.title,
    composer: entry.composer,
    arranger: entry.arranger,
    genre: entry.genre,
    period: entry.period,
    fileName: entry.file,
    musicXml: "",
    chosenKey: choice?.chosenKey,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt: choice?.lastOpenedAt ?? 0,
    edition: {
      file: entry.file,
      license: entry.license,
      source: entry.source,
    },
  };
}

/** The choices kept from a piece, when it is a built-in one. */
export function choiceOf(piece: Piece): Choice | undefined {
  return piece.edition === undefined
    ? undefined
    : {
        id: piece.id,
        chosenKey: piece.chosenKey,
        lastOpenedAt: piece.lastOpenedAt,
      };
}

export const manifestDecoder: D.Decoder<Entry[]> = D.list(
  D.combine<Entry>({
    id: D.field("id", D.string),
    file: D.field("file", D.string),
    title: D.field("title", D.string),
    composer: D.field("composer", D.string),
    arranger: D.oneOf([D.field("arranger", D.string), D.succeed("")]),
    license: D.field("license", D.string),
    source: D.field("source", D.string),
    genre: D.maybe(D.field("genre", Genre.decoder)),
    period: D.maybe(D.field("period", Period.decoder)),
  }),
);

export function encodeChoice(choice: Choice): Json {
  return {
    id: choice.id,
    lastOpenedAt: choice.lastOpenedAt,
    ...(choice.chosenKey === undefined
      ? {}
      : { chosenKey: Key.encodeChosen(choice.chosenKey) }),
  };
}

export const choiceDecoder: D.Decoder<Choice> = D.combine<Choice>({
  id: D.field("id", D.string),
  chosenKey: D.maybe(D.field("chosenKey", Key.chosenDecoder)),
  lastOpenedAt: D.field("lastOpenedAt", D.int),
});
