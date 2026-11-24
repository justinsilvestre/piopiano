/**
 * Reads the cadences DCML's annotators label in a movement's harmonies table, which the When in Rome copies of their analyses leave out.
 * DCML marks a cadence on the label where it arrives, as PAC, IAC, HC, DC, EC, or PC.
 */
import { fraction, parseTable } from "./phrase-starts.ts";

/** The kinds of cadence the experts' cadences are counted in: perfect and imperfect authentic, half, deceptive, evaded, and plagal. */
export type CadenceKind = "PAC" | "IAC" | "HC" | "DC" | "EC" | "PC";

export const CADENCE_KINDS: readonly CadenceKind[] = [
  "PAC",
  "IAC",
  "HC",
  "DC",
  "EC",
  "PC",
];

/** A labelled cadence: the measure as numbered, where it arrives within the measure in whole notes, and its kind. */
export type LabelledCadence = Readonly<{
  measure: number;
  offset: number;
  kind: CadenceKind;
}>;

/** The cadences of the table, in order, each once. Of a measure written with several endings, the last ending's are read. */
export function labelledCadencesOf(table: string): readonly LabelledCadence[] {
  const rows = parseTable(table);
  const lastColumn = new Map<string, number>();
  for (const row of rows)
    lastColumn.set(
      row.mn ?? "",
      Math.max(lastColumn.get(row.mn ?? "") ?? 0, Number(row.mc)),
    );
  const found: LabelledCadence[] = [];
  for (const row of rows) {
    const kind = CADENCE_KINDS.find((each) => each === row.cadence);
    if (kind === undefined || lastColumn.get(row.mn ?? "") !== Number(row.mc))
      continue;
    const cadence = {
      measure: Number(row.mn),
      offset: fraction(row.mn_onset),
      kind,
    };
    if (!found.some((each) => isSame(each, cadence))) found.push(cadence);
  }
  return found;
}

const isSame = (one: LabelledCadence, other: LabelledCadence) =>
  one.measure === other.measure &&
  one.offset === other.offset &&
  one.kind === other.kind;

/**
 * Where DCML's harmonies table for a movement lies within a folder of DCML's corpora, from the movement's `remote.json` in the When in Rome corpus,
 * which names the table its DCML analysis was converted from. Undefined where the analysis was not taken from DCML.
 */
export function dcmlHarmoniesFileOf(remoteJson: string): string | undefined {
  const remote = JSON.parse(remoteJson);
  const source = [remote.analysis_DCML_source, remote.analysis_source].find(
    (each) => typeof each === "string" && each.includes("/DCMLab/"),
  );
  const found = /\/DCMLab\/([^/]+)\/.*\/([^/]+)\.tsv$/.exec(source ?? "");
  return found === null
    ? undefined
    : `${found[1]}/harmonies/${found[2]}.harmonies.tsv`;
}
