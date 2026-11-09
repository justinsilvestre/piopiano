/** A built-in piece as listed in `public/built-in/manifest.json`, reduced to what the collections refer to. */
export type ManifestEntry = { id: string; file: string };

/** A group of built-in pieces as listed in `public/built-in/collections.json`. */
export type Collection = {
  id: string;
  title: string;
  description: string;
  pieces: string[];
};

/**
 * Lists every way in which the manifest and the collections disagree with each other or with the files on disk:
 * duplicate ids, missing files, pieces in no collection or in more than one, and collections naming unknown pieces.
 */
export function findCollectionProblems(
  manifest: ManifestEntry[],
  collections: Collection[],
  hasFile: (file: string) => boolean,
): string[] {
  const pieceIds = new Set(manifest.map((entry) => entry.id));
  const listedIds = collections.flatMap((collection) => collection.pieces);
  const listed = new Set(listedIds);
  return [
    ...duplicates(manifest.map((entry) => entry.id)).map(
      (id) => `Piece id ${id} appears more than once in the manifest.`,
    ),
    ...duplicates(collections.map((collection) => collection.id)).map(
      (id) => `Collection id ${id} appears more than once.`,
    ),
    ...manifest
      .filter((entry) => !hasFile(entry.file))
      .map((entry) => `File ${entry.file} of piece ${entry.id} is missing.`),
    ...[...pieceIds]
      .filter((id) => !listed.has(id))
      .map((id) => `Piece ${id} is in no collection.`),
    ...duplicates(listedIds).map(
      (id) => `Piece ${id} is in more than one collection.`,
    ),
    ...listedIds
      .filter((id) => !pieceIds.has(id))
      .map((id) => `Collections list ${id}, which is not in the manifest.`),
  ];
}

function duplicates(values: string[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}
