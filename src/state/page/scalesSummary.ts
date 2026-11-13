/**
 * The level heading and groupings shown on the scales home.
 */

import { equals } from "#core/equals.ts";
import { filterMap } from "#core/list.ts";
import type { Item } from "#state/scales/item.ts";
import * as ItemModule from "#state/scales/item.ts";
import type { Kind } from "#state/scales/kind.ts";
import * as Level from "#state/scales/level.ts";

/** "Initial level" for the first level, and "Level n of 8" for the others. */
export function levelHeading(level: number): string {
  if (level === 0) return "Initial level";
  return `${Level.name(level)} of ${Level.highest}`;
}

/** Items grouped under the first of their kinds, in the order the kinds first appear. */
export function groupByFirstKind(items: readonly Item[]): [Kind, Item[]][] {
  const pairs = filterMap((item: Item): readonly [Kind, Item] | undefined => {
    const kind = ItemModule.kinds(item)[0];
    return kind === undefined ? undefined : [kind, item];
  }, items);
  return groupBy((pair) => pair[0], pairs).map(([kind, kindPairs]) => [
    kind,
    kindPairs.map((pair) => pair[1]),
  ]);
}

/** Groups elements by key, in the order the keys first appear, keeping the elements' order within each group. */
export function groupBy<A, Key>(
  keyOf: (element: A) => Key,
  elements: readonly A[],
): [Key, A[]][] {
  const groups: [Key, A[]][] = [];
  for (const element of elements) insertGrouped(keyOf, element, groups);
  return groups;
}

function insertGrouped<A, Key>(
  keyOf: (element: A) => Key,
  element: A,
  groups: [Key, A[]][],
): void {
  const key = keyOf(element);
  const existing = groups.find(([groupKey]) => equals(groupKey, key));
  if (existing === undefined) groups.push([key, [element]]);
  else existing[1].push(element);
}
