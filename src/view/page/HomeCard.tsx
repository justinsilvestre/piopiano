import { Fragment } from "react";
import type { HomeList } from "#state/library/homeList.ts";
import * as Piece from "#state/library/piece.ts";
import { dateLine } from "#state/page/homeCard.ts";
import * as PieceRow from "#state/page/libraryPieceRow.ts";
import { isConfirming, type Rows } from "#state/page/ownPieceRow.ts";
import type { Place } from "#state/page/ownPiecesActions.ts";
import * as Route from "#state/route.ts";
import * as Format from "#state/ui/format.ts";
import {
  OwnPieceRowActions,
  OwnPieceRowConfirmation,
  OwnPieceRowNotes,
} from "#view/page/OwnPieceRow.tsx";
import { GradeLabelInline } from "#view/ui/GradeLabel.tsx";
import { ScorePairSideBySide } from "#view/ui/ScorePair.tsx";

/** The card of a piece in the given list. A piece of the user's own is marked "added by you" and has the ⋯ menu. */
export function HomeCard({
  rows,
  list,
  piece,
  place,
}: {
  rows: Rows;
  list: HomeList;
  piece: Piece.Piece;
  place: Place;
}) {
  if (isConfirming(rows.own, piece))
    return (
      <OwnPieceRowConfirmation
        className="home-card"
        piece={piece}
        place={place}
      />
    );
  const progress = rows.found.progress.get(piece.id);
  return (
    <li className="home-card">
      <span className="home-card-main">
        <a
          className="home-card-title"
          href={Route.toPath({ kind: "PieceRoute", value: piece.id })}
        >
          {piece.title}
        </a>
        <span className="home-card-byline">
          <Byline rows={rows} piece={piece} />
        </span>
      </span>
      <span className="home-card-scores">
        {progress === undefined ? (
          <span className="home-card-unpracticed">Not practiced</span>
        ) : (
          <ScorePairSideBySide scores={progress.scores} />
        )}
      </span>
      <span className="home-card-when">
        <span className="home-card-date">
          {dateLine(rows.found, list, piece)}
        </span>
        <span className="home-card-time">
          {progress === undefined
            ? ""
            : Format.practiceTime(progress.practiceMs)}
        </span>
      </span>
      <span className="home-card-actions">
        <OwnPieceRowActions own={rows.own} piece={piece} place={place} />
      </span>
      <OwnPieceRowNotes session={rows.session} piece={piece} place={place} />
    </li>
  );
}

function Byline({ rows, piece }: { rows: Rows; piece: Piece.Piece }) {
  const people = PieceRow.people(piece);
  const parts = [
    people === "" ? undefined : <Fragment key="people">{people}</Fragment>,
    <GradeLabelInline
      key="grade"
      pieceGrade={rows.found.grades.get(piece.id)}
    />,
    Piece.isBuiltIn(piece) ? undefined : (
      <Fragment key="own">added by you</Fragment>
    ),
  ].filter((part) => part !== undefined);
  return parts.map((part, index) => (
    <Fragment key={part.key}>
      {index === 0 ? null : " · "}
      {part}
    </Fragment>
  ));
}
