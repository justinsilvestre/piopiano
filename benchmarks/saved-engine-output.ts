/**
 * Keeps the engine's snapshots of each piece of a benchmark run in a folder, labelled with the engine that made them,
 * so that a later run can score them again without the engine.
 * Each piece has two files: its snapshots (see `saved-snapshots.ts`), and its label as JSON, which is written last,
 * so that snapshots cut short by an interrupted run have no label and are never read.
 */
import fs from "node:fs";
import path from "node:path";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import {
  type EngineVersion,
  engineName,
  isSameEngine,
} from "./engine-version.ts";
import { bytesOfSnapshots, snapshotsOfBytes } from "./saved-snapshots.ts";

/** What a piece's saved snapshots were made from and with. */
export type SavedLabel = Readonly<{
  piece: string;
  engine: EngineVersion;
  /** The number of measures the run stopped after, if it was given one. */
  measures: number | undefined;
  events: number;
}>;

/** Keeps the piece's snapshots, replacing any kept before. */
export function savePiece(
  folder: string,
  label: SavedLabel,
  snapshots: readonly Snapshot[],
): void {
  const { labelFile, snapshotsFile } = filesOf(folder, label.piece);
  fs.mkdirSync(folder, { recursive: true });
  fs.rmSync(labelFile, { force: true });
  fs.writeFileSync(snapshotsFile, bytesOfSnapshots(snapshots));
  fs.writeFileSync(labelFile, `${JSON.stringify(label, undefined, 1)}\n`);
}

/** The piece's kept snapshots. Throws where they are missing. */
export function loadedPiece(
  folder: string,
  piece: string,
): readonly Snapshot[] {
  return snapshotsOfBytes(
    fs.readFileSync(filesOf(folder, piece).snapshotsFile),
  );
}

/** What keeps each piece's saved snapshots from being scored as the engine and measures asked for, one line per piece; none where they all can be. */
export function problemsOfSaved(
  folder: string,
  pieces: readonly string[],
  asked: Pick<SavedLabel, "engine" | "measures">,
): readonly string[] {
  return pieces.flatMap((piece) => {
    const problem = problemOf(labelOf(folder, piece), asked);
    return problem === undefined ? [] : [`${piece}: ${problem}`];
  });
}

/** The piece's name as it is written in file names. */
export const fileNameOf = (name: string) => name.replaceAll(/[^\w.-]+/g, "_");

function problemOf(
  label: SavedLabel | undefined,
  asked: Pick<SavedLabel, "engine" | "measures">,
): string | undefined {
  if (label === undefined) return "no saved output";
  if (!isSameEngine(label.engine, asked.engine))
    return `saved from engine ${engineName(label.engine)}, not ${engineName(asked.engine)}`;
  if (label.measures !== asked.measures)
    return `saved for ${label.measures ?? "all"} measures, not ${asked.measures ?? "all"}`;
  return undefined;
}

function labelOf(folder: string, piece: string): SavedLabel | undefined {
  const { labelFile, snapshotsFile } = filesOf(folder, piece);
  if (!fs.existsSync(labelFile) || !fs.existsSync(snapshotsFile))
    return undefined;
  return JSON.parse(fs.readFileSync(labelFile, "utf8"));
}

function filesOf(folder: string, piece: string) {
  const base = path.join(folder, fileNameOf(piece));
  return {
    labelFile: `${base}.json`,
    snapshotsFile: `${base}.snapshots.gz`,
  };
}
