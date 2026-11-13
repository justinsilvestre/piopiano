/**
 * The items of a scales level check.
 */
import * as Random from "#core/random.ts";
import type { Item as ItemType } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as Kind from "#state/scales/kind.ts";

/** Picks one item for each kind the level's items cover, skipping kinds an earlier pick already covers, and returns the seed it leaves. */
export function choose(
  seed: Random.Seed,
  items: readonly ItemType[],
): [ItemType[], Random.Seed] {
  let state: [ItemType[], Random.Seed] = [[], seed];
  for (const kind of kindsOf(items)) state = pickForKind(items, kind, state);
  return [[...state[0]].reverse(), state[1]];
}

function pickForKind(
  items: readonly ItemType[],
  kind: Kind.Kind,
  [picked, seed]: [ItemType[], Random.Seed],
): [ItemType[], Random.Seed] {
  const candidates = items.filter((item) => isOfKind(kind, item));
  if (picked.some((item) => isOfKind(kind, item)) || candidates.length === 0)
    return [picked, seed];
  const [index, nextSeed] = Random.step(
    Random.int(0, candidates.length - 1),
    seed,
  );
  return [[...candidates.slice(index, index + 1), ...picked], nextSeed];
}

function isOfKind(kind: Kind.Kind, item: ItemType): boolean {
  return Item.kinds(item).some((other) => Kind.id(other) === Kind.id(kind));
}

/** The kinds the items belong to, in order of first appearance. */
function kindsOf(items: readonly ItemType[]): Kind.Kind[] {
  const kept: Kind.Kind[] = [];
  for (const kind of items.flatMap(Item.kinds))
    if (!kept.some((other) => Kind.id(other) === Kind.id(kind)))
      kept.push(kind);
  return kept;
}
