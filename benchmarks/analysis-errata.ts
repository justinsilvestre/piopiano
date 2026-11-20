import {
  type MeasureShift,
  shiftedTable,
  shiftedText,
} from "./measure-shift.ts";

/**
 * Known errors in the reference analyses, corrected in the text before it is read.
 * Each is a mistake of transcription that no analyst holds, found where the score plainly contradicts the label,
 * or a difference between the analysis's measure numbers and the benchmark's.
 */
const ERRATA: readonly Erratum[] = [
  {
    file: "Mozart,_Wolfgang_Amadeus/K330/2/analysis_DT.txt",
    find: "m41-60 = m1-20",
    replace: "m41 F: I b3 V7\nm42-60 = m2-20",
    reason:
      "The return of the opening at m. 41 is copied from mm. 1–20 without restating F major, so it would be read in the F minor of the middle section; the music is in F major, as at m. 1.",
  },
  {
    file: "Mozart,_Wolfgang_Amadeus/K310/3/analysis_DT.txt",
    find: "m143 I\n",
    replace: "m143 A: I\n",
    reason:
      'The C section at m. 143 is labelled "rounded binary theme in A major" in the file\'s own note, but no "A:" is written, so it would be read in the A minor before it; the music is in A major.',
  },
  ...["analysis.txt", "analysis_DT.txt"].map(
    (name) =>
      ({
        file: `Mozart,_Wolfgang_Amadeus/K311/3/${name}`,
        shiftFrom: 174,
        by: 2,
        reason:
          "The score writes the cadenza after m. 173 in two measures with no number of their own (X1 and X2), which the benchmark counts and the analysis does not, so every label from the return of the opening at m. 174 on would fall two measures before its music.",
      }) satisfies Erratum,
  ),
];

type Erratum = Readonly<{
  /** The analysis file's path within the When in Rome corpus. */
  file: string;
  reason: string;
}> &
  (Readonly<{ find: string; replace: string }> | MeasureShift);

/** The analysis text with the known errors of its file corrected. */
export function correctedAnalysis(filePath: string, text: string): string {
  return errataOf(filePath).reduce(
    (corrected, each) =>
      "find" in each
        ? corrected.replace(each.find, each.replace)
        : shiftedText(corrected, each),
    text,
  );
}

/** DCML's harmonies table for the movement of the analysis file, with the measure numbers its errata move moved as well. */
export function correctedHarmoniesTable(
  analysisPath: string,
  table: string,
): string {
  return errataOf(analysisPath).reduce(
    (corrected, each) =>
      "find" in each ? corrected : shiftedTable(corrected, each),
    table,
  );
}

const errataOf = (filePath: string) =>
  ERRATA.filter((each) => filePath.endsWith(each.file));
