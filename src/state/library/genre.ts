/** The kind of music a piece is, chosen from a fixed list. */

import { sortBy } from "#core/compare.ts";
import * as D from "#core/decode.ts";
import type { Json } from "#core/json.ts";

export type Genre =
  | "Classical"
  | "Jazz"
  | "Pop"
  | "FilmAndGame"
  | "Folk"
  | "Exercise";

export const all: readonly Genre[] = [
  "Classical",
  "Jazz",
  "Pop",
  "FilmAndGame",
  "Folk",
  "Exercise",
];

export function label(genre: Genre): string {
  switch (genre) {
    case "Classical":
      return "Classical";
    case "Jazz":
      return "Jazz";
    case "Pop":
      return "Pop";
    case "FilmAndGame":
      return "Film and game";
    case "Folk":
      return "Folk";
    case "Exercise":
      return "Exercise";
  }
}

/** Each genre among the given ones once, the most common first. Genres equally common keep the order of `all`. */
export function mostCommonFirst(genres: readonly Genre[]): Genre[] {
  const count = (genre: Genre) =>
    genres.filter((other) => other === genre).length;
  return sortBy(
    (genre) => -count(genre),
    all.filter((genre) => count(genre) > 0),
  );
}

/** The genres to choose from, after an entry for none with the given label. */
export function choices(
  noneLabel: string,
): readonly (readonly [string, Genre | undefined])[] {
  return [
    [noneLabel, undefined],
    ...all.map((genre) => [label(genre), genre] as const),
  ];
}

/** Reads a genre from its label, as the user and the assistant see it. */
export function fromLabel(text: string): Genre | undefined {
  return all.filter((genre) => label(genre) === text)[0];
}

export function encode(genre: Genre): Json {
  return label(genre);
}

export const decoder: D.Decoder<Genre> = D.andThen((text: string) => {
  const genre = fromLabel(text);
  return genre === undefined
    ? D.fail<Genre>("unknown genre")
    : D.succeed(genre);
}, D.string);
