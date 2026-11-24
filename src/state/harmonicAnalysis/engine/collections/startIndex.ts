/**
 * Hypotheses picked out of a list by where they begin, without reading the whole list each time.
 * The index of a list is built once and kept while the list is, so that the many lookups made in one list share it.
 */
type Placed = Readonly<{ start: number }>;

const positionsByList = new WeakMap<
  readonly Placed[],
  ReadonlyMap<number, readonly number[]>
>();

/** The items of the list that begin at one of the given events, in the list's order. */
export function beginningAtAny<Item extends Placed>(
  items: readonly Item[],
  starts: Iterable<number>,
): readonly Item[] {
  const positions = positionsOf(items);
  const found = new Set<number>();
  for (const start of starts)
    for (const position of positions.get(start) ?? []) found.add(position);
  return [...found].sort((a, b) => a - b).map((each) => items[each] as Item);
}

/** Where in the list the items beginning at each event lie. */
function positionsOf(
  items: readonly Placed[],
): ReadonlyMap<number, readonly number[]> {
  const known = positionsByList.get(items);
  if (known !== undefined) return known;
  const positions = new Map<number, number[]>();
  items.forEach((item, position) => {
    const list = positions.get(item.start);
    if (list === undefined) positions.set(item.start, [position]);
    else list.push(position);
  });
  positionsByList.set(items, positions);
  return positions;
}
