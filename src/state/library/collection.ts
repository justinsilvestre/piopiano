import * as D from "#core/decode.ts";
import { filterMap } from "#core/list.ts";

/** `pieces` holds the ids of the collection's pieces in the order of the set. */
export type Collection = Readonly<{
  id: string;
  title: string;
  description: string;
  pieces: readonly string[];
}>;

/** The collection each built-in piece belongs to, by piece id. */
export function membership(
  collections: readonly Collection[],
): ReadonlyMap<string, Collection> {
  const byPiece = new Map<string, Collection>();
  for (const collection of collections)
    for (const pieceId of collection.pieces) byPiece.set(pieceId, collection);
  return byPiece;
}

/** The pieces of a collection that are present, in the order of the set. */
export function presentPieces<Piece>(
  piecesById: ReadonlyMap<string, Piece>,
  collection: Collection,
): Piece[] {
  return filterMap((pieceId) => piecesById.get(pieceId), collection.pieces);
}

/** How many of a collection's pieces are among the given piece ids, such as those present or those practiced. */
export function countAmong(
  pieceIds: ReadonlySet<string>,
  collection: Collection,
): number {
  return collection.pieces.filter((pieceId) => pieceIds.has(pieceId)).length;
}

export const decoder: D.Decoder<Collection> = D.combine<Collection>({
  id: D.field("id", D.string),
  title: D.field("title", D.string),
  description: D.oneOf([D.field("description", D.string), D.succeed("")]),
  pieces: D.field("pieces", D.list(D.string)),
});
