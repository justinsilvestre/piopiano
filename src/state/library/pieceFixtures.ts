/** Builders for library pieces in tests. Every piece starts as the user's own, with its lowercased title as its id and no other details. */
import type { Collection } from "#state/library/collection.ts";
import type { Genre } from "#state/library/genre.ts";
import type { Period } from "#state/library/period.ts";
import type { Piece } from "#state/library/piece.ts";

export function piece(title: string): Piece {
  return {
    id: title.toLowerCase(),
    title,
    composer: "",
    arranger: "",
    genre: undefined,
    period: undefined,
    fileName: "",
    musicXml: "",
    chosenKey: undefined,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt: 0,
    edition: undefined,
  };
}

export function builtIn(original: Piece): Piece {
  return {
    ...original,
    edition: { file: `${original.id}.musicxml`, license: "", source: "" },
  };
}

export function by(composer: string, original: Piece): Piece {
  return { ...original, composer };
}

export function arrangedBy(arranger: string, original: Piece): Piece {
  return { ...original, arranger };
}

export function inGenre(genre: Genre, original: Piece): Piece {
  return { ...original, genre };
}

export function inPeriod(period: Period, original: Piece): Piece {
  return { ...original, period };
}

/** Marks the piece as added, and so listed as opened, at the given time. */
export function addedAt(millis: number, original: Piece): Piece {
  return { ...original, addedAt: millis, lastOpenedAt: millis };
}

export function openedAt(millis: number, original: Piece): Piece {
  return { ...original, lastOpenedAt: millis };
}

/** A collection of the given pieces, in that order, with its lowercased title as its id. */
export function collection(
  title: string,
  members: readonly Piece[],
): Collection {
  return {
    id: title.toLowerCase(),
    title,
    description: "",
    pieces: members.map((member) => member.id),
  };
}
