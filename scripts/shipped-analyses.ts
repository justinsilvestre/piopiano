/** A built-in piece's analysis as the Elm analysis worker answers it: its grade and its excerpts as the exercise index stores them. */
export type PieceIndex = {
  pieceId: string;
  analyserVersion: number;
  grade: unknown;
  excerpts: unknown[];
};

/** A built-in piece's analysis as shipped, with a hash of the score file it was made from. */
export type ShippedAnalysis = PieceIndex & { scoreHash: string };

/** The built-in pieces' exercise index, as the app reads it when sight-reading first needs it. */
export type ExerciseIndexFile = {
  analyserVersion: number;
  pieces: [string, unknown[]][];
};

/** The built-in pieces' grades, as the app reads them at startup. */
export type PieceGradesFile = {
  analyserVersion: number;
  grades: Record<string, unknown>;
};

/** The hashes of the score files the shipped analyses were made from, which only this script reads. */
export type ScoreHashesFile = {
  analyserVersion: number;
  scoreHashes: Record<string, string>;
};

export type ShippedFiles = {
  index: ExerciseIndexFile;
  grades: PieceGradesFile;
  hashes: ScoreHashesFile;
};

/** What the analysis of one built-in piece must match to count as up to date. */
export type Expected = { pieceId: string; scoreHash: string };

/**
 * Gathers each piece's shipped analysis from the three shipped files. A piece missing from any of them is left out,
 * and a piece whose files were written by different versions of the analyser counts as made by none.
 */
export function shippedAnalyses(files: ShippedFiles): ShippedAnalysis[] {
  const versions = [files.index, files.grades, files.hashes].map(
    (file) => file.analyserVersion,
  );
  const analyserVersion = versions.every((version) => version === versions[0])
    ? (versions[0] ?? -1)
    : -1;
  return files.index.pieces
    .filter(
      ([pieceId]) =>
        pieceId in files.grades.grades && pieceId in files.hashes.scoreHashes,
    )
    .map(([pieceId, excerpts]) => ({
      pieceId,
      analyserVersion,
      grade: files.grades.grades[pieceId],
      excerpts,
      scoreHash: files.hashes.scoreHashes[pieceId] ?? "",
    }));
}

/**
 * Lists the ids of the built-in pieces whose shipped analysis is missing, was made from another version of
 * the score, or was made by another version of the analyser.
 */
export function outdatedPieceIds(
  expected: Expected[],
  shipped: ShippedAnalysis[],
  analyserVersion: number,
): string[] {
  const byId = new Map(shipped.map((analysis) => [analysis.pieceId, analysis]));
  return expected
    .filter((piece) => {
      const analysis = byId.get(piece.pieceId);
      return (
        analysis?.scoreHash !== piece.scoreHash ||
        analysis.analyserVersion !== analyserVersion
      );
    })
    .map((piece) => piece.pieceId);
}

/** Lists the ids of shipped analyses for pieces no longer in the library. */
export function leftoverPieceIds(
  expected: Expected[],
  shipped: ShippedAnalysis[],
): string[] {
  const ids = new Set(expected.map((piece) => piece.pieceId));
  return shipped
    .map((analysis) => analysis.pieceId)
    .filter((id) => !ids.has(id));
}

/**
 * Writes the analyses as the three shipped files, with one piece per line, so that a change to one piece shows as one
 * changed line in each.
 */
export function formatShippedFiles(
  analyses: ShippedAnalysis[],
  analyserVersion: number,
): { index: string; grades: string; hashes: string } {
  return {
    index: formatObject(
      analyserVersion,
      "pieces",
      analyses.map((analysis) =>
        JSON.stringify([analysis.pieceId, analysis.excerpts]),
      ),
      "[",
      "]",
    ),
    grades: formatObject(
      analyserVersion,
      "grades",
      analyses.map((analysis) => entry(analysis.pieceId, analysis.grade)),
      "{",
      "}",
    ),
    hashes: formatObject(
      analyserVersion,
      "scoreHashes",
      analyses.map((analysis) => entry(analysis.pieceId, analysis.scoreHash)),
      "{",
      "}",
    ),
  };
}

function entry(key: string, value: unknown): string {
  return `${JSON.stringify(key)}:${JSON.stringify(value ?? null)}`;
}

function formatObject(
  analyserVersion: number,
  field: string,
  lines: string[],
  open: string,
  close: string,
): string {
  return `{"analyserVersion":${analyserVersion},"${field}":${open}\n${lines.join(",\n")}\n${close}}\n`;
}
