/**
 * Which bars are outlined together while one is pointed at. A shape drawn joined to the bars of other readings, such as a tail joined to its chord's bar,
 * belongs to those bars: pointing at the shape outlines them, and pointing at one of them outlines the shape.
 */

/** A bar by its reading's id, with the readings whose bars it is drawn joined to, if any. */
type Linkable = Readonly<{ id: string; joinedTo?: readonly string[] }>;

/** The ids of the readings whose bars are outlined while the given reading is pointed at. */
export function linkedIdsOf(
  bars: readonly Linkable[],
  pointedId: string | undefined,
): ReadonlySet<string> {
  if (pointedId === undefined) return new Set();
  const pointed = bars.find((bar) => bar.id === pointedId);
  const joined = bars.filter((bar) => bar.joinedTo?.includes(pointedId));
  return new Set([
    ...(pointed?.joinedTo ?? []),
    ...joined.map((bar) => bar.id),
  ]);
}

/** The ids of the readings that some shape is drawn joined to. */
export function idsJoinedToOf(bars: readonly Linkable[]): ReadonlySet<string> {
  return new Set(bars.flatMap((bar) => bar.joinedTo ?? []));
}
