/** Home on a first visit, before anything is added, opened, or practiced: two ways in, a built-in collection or the user's own files. */
import { filterMap } from "#core/list.ts";
import type { Collection } from "#state/library/collection.ts";

/** The collections offered to start with, in the order shown. */
export const featuredCollectionIds: readonly string[] = [
  "easy-classics",
  "teaching-pieces",
];

export function featured(collections: readonly Collection[]): Collection[] {
  return filterMap(
    (id) => collections.find((collection) => collection.id === id),
    featuredCollectionIds,
  );
}
