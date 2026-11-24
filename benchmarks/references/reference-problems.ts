/** Finds why a piece of the reference set cannot be measured, from the files it needs. */
import fs from "node:fs";
import path from "node:path";
import { readPiece } from "../analysts/analyst-pieces.ts";
import { pairProblemOf } from "../analysts/pair-problem.ts";
import type { ReferencePiece } from "./reference-set.ts";
import { themeEndOf } from "./theme-end.ts";

/** Where the piece's files are, and the sets of variations whose converted score is not to be used for the theme. */
export type ProblemContext = Readonly<{
  paths: Readonly<{ score: string; analyses: readonly string[] }>;
  analysisFolder: string;
  themesNotUsable: ReadonlySet<string>;
}>;

/** Why the piece cannot be measured, or undefined where it can. */
export function problemOf(
  piece: ReferencePiece,
  { paths, analysisFolder, themesNotUsable }: ProblemContext,
): string | undefined {
  const missing = paths.analyses.find((file) => !fs.existsSync(file));
  if (missing !== undefined) return `no analysis at ${missing}`;
  if (!fs.existsSync(paths.score)) return `no score at ${paths.score}`;
  if (
    piece.score.root === "Tavern" &&
    themesNotUsable.has(path.basename(piece.folder))
  )
    return "the manifest of the converted TAVERN scores marks its score as not usable for the theme";
  if (
    piece.ends === "Theme" &&
    themeEndOf(fs.readFileSync(paths.analyses[0] ?? "", "utf8")) === undefined
  )
    return "its first analysis does not mark where the theme ends";
  if (paths.analyses.length < 2) return undefined;
  const analysed = readPiece(path.dirname(analysisFolder), analysisFolder);
  return pairProblemOf(
    analysed,
    piece.analyses.experts.map((each) => each.file),
  );
}
