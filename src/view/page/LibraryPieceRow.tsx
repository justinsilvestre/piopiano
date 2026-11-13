import type { ReactNode } from "react";
import type { Piece } from "#state/library/piece.ts";
import {
  type Context,
  details,
  people,
  place,
  whenParts,
} from "#state/page/libraryPieceRow.ts";
import * as Route from "#state/route.ts";
import { GradeLabelStacked } from "#view/ui/GradeLabel.tsx";
import { ScorePairSideBySide } from "#view/ui/ScorePair.tsx";

/**
 * How the row appears where it is shown. Inside a collection's group a row has its number in the set and leaves out the collection, and the composer too when the whole collection shares one.
 * `actions` and `notes` hold the controls and assistant notes of the user's own pieces.
 */
export type Shown = Readonly<{
  number: number | undefined;
  withComposer: boolean;
  withCollection: boolean;
  actions: ReactNode;
  notes: ReactNode;
}>;

export function LibraryPieceRow({
  found,
  shown,
  piece,
}: {
  found: Context;
  shown: Shown;
  piece: Piece;
}) {
  const progress = found.progress.get(piece.id);
  return (
    <li className="piece-row">
      <span className="piece-row-heading">
        <a
          className="piece-row-title"
          href={Route.toPath({ kind: "PieceRoute", value: piece.id })}
        >
          {numbered(shown.number, piece.title)}
        </a>
        {shown.withComposer && people(piece) !== "" ? (
          <span className="piece-row-composer">{` · ${people(piece)}`}</span>
        ) : null}
      </span>
      <span className="piece-row-grade">
        <GradeLabelStacked pieceGrade={found.grades.get(piece.id)} />
      </span>
      <span className="piece-row-scores">
        {progress === undefined ? (
          <span className="piece-row-unpracticed">Not practiced</span>
        ) : (
          <ScorePairSideBySide scores={progress.scores} />
        )}
      </span>
      <span className="piece-row-more">
        <span className="piece-row-details">
          {details(place(found.membership, shown.withCollection, piece), piece)}
        </span>
        <span className="piece-row-when">
          {whenParts(found.zone, found.now, progress, piece).map((part) => (
            <span key={part}>{part}</span>
          ))}
        </span>
      </span>
      <span className="piece-row-actions">{shown.actions}</span>
      {shown.notes}
    </li>
  );
}

function numbered(number: number | undefined, title: string): string {
  return number === undefined ? title : `${number}. ${title}`;
}
