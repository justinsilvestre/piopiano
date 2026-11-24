/** Decides which pieces of the reference set can be measured, from the files each needs. */
import fs from "node:fs";
import path from "node:path";
import type { LeftOut } from "../runs/agreement-summary.ts";
import { problemOf } from "./reference-problems.ts";
import { pathsOf, type ReferencePiece, type Root } from "./reference-set.ts";
import { themesNotUsable } from "./tavern-manifest.ts";

/** A piece that can be measured, with its score and its experts' analyses. */
export type Planned = Readonly<{
  piece: ReferencePiece;
  paths: ReturnType<typeof pathsOf>;
}>;

/** Of the pieces, those that can be measured, and the rest with why not, given where each root is. */
export function plannedPieces(
  pieces: readonly ReferencePiece[],
  roots: Readonly<Record<Root, string>>,
) {
  const manifest = path.join(roots.Tavern, "manifest.tsv");
  const notUsable = fs.existsSync(manifest)
    ? themesNotUsable(fs.readFileSync(manifest, "utf8"))
    : new Set<string>();
  const runnable: Planned[] = [];
  const leftOut: LeftOut[] = [];
  for (const piece of pieces) {
    const paths = pathsOf(piece, roots);
    const reason = problemOf(piece, {
      paths,
      analysisFolder: path.join(roots[piece.analyses.root], piece.folder),
      themesNotUsable: notUsable,
    });
    if (reason === undefined) runnable.push({ piece, paths });
    else leftOut.push({ name: piece.name, reason });
  }
  return { runnable, leftOut };
}
