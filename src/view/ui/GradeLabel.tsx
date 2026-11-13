import clsx from "clsx";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as PieceGradeModule from "#state/sightReading/pieceGrade.ts";
import { inlineText, partsText } from "#state/ui/gradeLabel.ts";

/** The grade on one line, and the harder passage's grade on a small line below it. */
export function GradeLabelStacked({
  pieceGrade,
}: {
  pieceGrade: PieceGrade | undefined;
}) {
  if (pieceGrade === undefined)
    return (
      <span className="grade-label grade-label-unknown">
        {inlineText(undefined)}
      </span>
    );
  const { grade, harderPassage } = pieceGrade;
  return (
    <span className="grade-label">
      <span>{PieceGradeModule.label(grade)}</span>
      {harderPassage !== undefined && (
        <span className="grade-label-parts">
          {partsText(harderPassage.grade)}
        </span>
      )}
    </span>
  );
}

export function GradeLabelInline({
  pieceGrade,
}: {
  pieceGrade: PieceGrade | undefined;
}) {
  return (
    <span
      className={clsx("grade-label-inline", {
        "grade-label-unknown": pieceGrade === undefined,
      })}
    >
      {inlineText(pieceGrade)}
    </span>
  );
}
