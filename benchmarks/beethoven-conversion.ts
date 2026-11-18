/** Names DCML's Beethoven score for a movement, and writes and reads the manifest of the scores converted to MusicXML. */

/** One converted score: its piece folder, the DCML file it was converted from and that file's hash, the converter, the converted score's hash, and remarks. */
export type ConversionRow = Readonly<{
  piece: string;
  sourceFile: string;
  sourceHash: string;
  converter: string;
  scoreHash: string;
  remarks: string;
}>;

const COLUMNS = [
  ["piece", "piece"],
  ["source_file", "sourceFile"],
  ["source_sha256", "sourceHash"],
  ["converter", "converter"],
  ["score_sha256", "scoreHash"],
  ["remarks", "remarks"],
] as const;

/** The file name of DCML's score for a movement, such as `01-1.mscx`, from the movement's `remote.json` in the When in Rome corpus. */
export function sourceNameOf(remoteJson: string): string {
  const { sonata_number, movement } = JSON.parse(remoteJson);
  return `${String(sonata_number).padStart(2, "0")}-${movement}.mscx`;
}

export function manifestOf(rows: readonly ConversionRow[]): string {
  const lines = rows.map((row) =>
    COLUMNS.map(([, field]) => row[field]).join("\t"),
  );
  return `${[COLUMNS.map(([column]) => column).join("\t"), ...lines].join("\n")}\n`;
}

export function rowsOfManifest(manifest: string): ConversionRow[] {
  const [, ...lines] = manifest.split(/\r?\n/).filter((line) => line !== "");
  return lines.map((line) => {
    const cells = line.split("\t");
    return Object.fromEntries(
      COLUMNS.map(([, field], index) => [field, cells[index] ?? ""]),
    ) as ConversionRow;
  });
}
