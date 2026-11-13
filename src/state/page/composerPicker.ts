/**
 * Choosing a composer: the most common ones as chips, and every composer from A to Z with a search over the list.
 * A composer is the name as written in the pieces' details, given with the number of pieces each chip or entry would show.
 */
import { words } from "#core/basics.ts";
import { sortBy } from "#core/compare.ts";
import * as Composer from "#state/library/composer.ts";

/** The given number of composers with the most pieces, from A to Z among equals, then the selected composer if they are not among them. */
export function common(
  size: number,
  selected: string | undefined,
  composers: readonly (readonly [string, number])[],
): readonly (readonly [string, number])[] {
  const top = sortBy(
    ([composer, count]) => [-count, Composer.sortKey(composer)] as const,
    composers,
  ).slice(0, Math.max(0, size));
  if (selected === undefined) return top;
  if (top.some(([composer]) => composer === selected)) return top;
  return [...top, [selected, countOf(selected, composers)] as const];
}

function countOf(
  composerName: string,
  composers: readonly (readonly [string, number])[],
): number {
  return composers.find(([composer]) => composer === composerName)?.[1] ?? 0;
}

/** The composers from A to Z whose names contain every typed word, ignoring case and accents. */
export function search(
  typed: string,
  composers: readonly (readonly [string, number])[],
): readonly (readonly [string, number])[] {
  const typedWords = words(typed).map((word) => Composer.sortKey(word).trim());
  return sortBy(
    ([composer]) => Composer.sortKey(composer),
    composers.filter(([composer]) =>
      typedWords.every((word) => Composer.sortKey(composer).includes(word)),
    ),
  );
}
