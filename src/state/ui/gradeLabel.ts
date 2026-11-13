/** A piece's grade, with the grade its much harder passage reaches, as in "Grade 1" and "(parts at 2)". */

import * as PieceGrade from "#state/sightReading/pieceGrade.ts";

/** The grade and the harder passage's grade on one line, as in "Grade 3 (parts at 4)". */
export function inlineText(
  pieceGrade: PieceGrade.PieceGrade | undefined,
): string {
  if (pieceGrade === undefined) return "Working out grade";
  const { grade, harderPassage } = pieceGrade;
  return (
    PieceGrade.label(grade) +
    (harderPassage === undefined ? "" : ` ${partsText(harderPassage.grade)}`)
  );
}

/** The grade of a harder passage, as in "(parts at 2)", "(parts at Initial)", or "(parts at Beyond 8)". */
export function partsText(grade: number): string {
  return `(parts at ${shortName(grade)})`;
}

function shortName(grade: number): string {
  if (grade >= PieceGrade.beyond) return "Beyond 8";
  if (grade <= 0) return "Initial";
  return String(grade);
}
