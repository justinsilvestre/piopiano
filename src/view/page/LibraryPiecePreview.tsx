import type { Piece } from "#state/library/piece.ts";
import { byline } from "#state/page/libraryPiecePreview.ts";
import type { Context } from "#state/page/libraryPieceRow.ts";
import * as Route from "#state/route.ts";
import { ScorePairSideBySide } from "#view/ui/ScorePair.tsx";

/** `withComposer` is unset when the whole collection shares one composer, who is then named on the collection. */
export function LibraryPiecePreview({
  found,
  withComposer,
  piece,
}: {
  found: Context;
  withComposer: boolean;
  piece: Piece;
}) {
  const progress = found.progress.get(piece.id);
  return (
    <li className="piece-preview">
      <span className="piece-preview-main">
        <a
          className="piece-preview-title"
          href={Route.toPath({ kind: "PieceRoute", value: piece.id })}
        >
          {piece.title}
        </a>
        <span className="piece-preview-byline">
          {byline(withComposer, found.grades.get(piece.id), piece)}
        </span>
      </span>
      {progress === undefined ? null : (
        <ScorePairSideBySide scores={progress.scores} />
      )}
    </li>
  );
}
