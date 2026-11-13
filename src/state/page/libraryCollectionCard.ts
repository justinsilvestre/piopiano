/** A collection in the library's list: its heading with genres, grade range, and progress, its description, and a preview of its first matching pieces in the current sort. */
import { maximum, minimum } from "#core/list.ts";
import type { Genre } from "#state/library/genre.ts";
import * as GenreModule from "#state/library/genre.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import * as Format from "#state/ui/format.ts";

/** How many pieces a group holds, how many of them match the chips, and how many of the matching ones are practiced. */
export type Tally = Readonly<{
  total: number;
  matching: number;
  practiced: number;
}>;

export const previewCount = 3;

/** The genres of a collection's pieces, as in "Classical, Folk", or nothing when none is known. */
export function genresText(genres: readonly Genre[]): string | undefined {
  if (genres.length === 0) return undefined;
  return genres.map(GenreModule.label).join(", ");
}

/** The easiest and hardest grades among the given ones, as in "Initial to Grade 4", or one grade when they are all the same. */
export function gradeRange(grades: readonly number[]): string | undefined {
  const easiest = minimum(grades);
  const hardest = maximum(grades);
  if (easiest === undefined || hardest === undefined) return undefined;
  if (easiest === hardest) return PieceGrade.label(easiest);
  return `${PieceGrade.label(easiest)} to ${PieceGrade.label(hardest)}`;
}

/** The size of a group and how much of it is practiced: "19 pieces · 4 practiced", or with chips chosen, "5 of 19 match · 1 practiced", where only matching pieces count. */
export function progressText(narrowed: boolean, tally: Tally): string {
  if (narrowed)
    return `${tally.matching} of ${tally.total} match · ${
      tally.practiced === 0 ? "none practiced" : `${tally.practiced} practiced`
    }`;
  return `${Format.quantity(tally.total, "piece", "pieces")} · ${
    tally.practiced === 0 ? "not started" : `${tally.practiced} practiced`
  }`;
}

/** The link to the rest of a group, after the given number of previews: "Open collection (16 more)", or with chips chosen, "Show the 3 other matches". */
export function moreText(
  narrowed: boolean,
  tally: Tally,
  shown: number,
): string {
  if (narrowed && tally.matching > shown) {
    if (tally.matching - shown === 1) return "Show the other match";
    return `Show the ${tally.matching - shown} other matches`;
  }
  if (!narrowed && tally.total > shown)
    return `Open collection (${tally.total - shown} more)`;
  return "Open collection";
}
