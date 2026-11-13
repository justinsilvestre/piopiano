import type { ReactNode } from "react";
import { actions } from "#state/app/appAction.ts";
import * as Piece from "#state/library/piece.ts";
import * as RowNote from "#state/page/libraryRowNote.ts";
import { isConfirming, type Rows } from "#state/page/ownPieceRow.ts";
import type { Model } from "#state/page/ownPieces.ts";
import type { Place } from "#state/page/ownPiecesActions.ts";
import * as Session from "#state/session.ts";
import * as Assistant from "#state/settings/assistant.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LibraryPieceRow } from "#view/page/LibraryPieceRow.tsx";
import { OwnPieceMenu } from "#view/page/OwnPieceMenu.tsx";

/** A library row naming the piece's collection, or "Added by you", when `withCollection` is set. */
export function OwnPieceRowRow({
  rows,
  withCollection,
  piece,
  place,
}: {
  rows: Rows;
  withCollection: boolean;
  piece: Piece.Piece;
  place: Place;
}) {
  if (isConfirming(rows.own, piece))
    return (
      <OwnPieceRowConfirmation
        className="piece-row"
        piece={piece}
        place={place}
      />
    );
  return (
    <LibraryPieceRow
      found={rows.found}
      shown={{
        number: undefined,
        withComposer: true,
        withCollection,
        actions: (
          <OwnPieceRowActions own={rows.own} piece={piece} place={place} />
        ),
        notes: (
          <OwnPieceRowNotes
            session={rows.session}
            piece={piece}
            place={place}
          />
        ),
      }}
      piece={piece}
    />
  );
}

/** The question whether to delete the piece, as a list item with the given class. */
export function OwnPieceRowConfirmation({
  className,
  piece,
  place,
}: {
  className: string;
  piece: Piece.Piece;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  return (
    <li className={`${className} piece-row-confirming`}>
      <span className="piece-row-confirm-text">
        Delete <strong>{piece.title}</strong>? Its sections and progress will be
        deleted too.
      </span>
      <span className="piece-row-confirm-buttons">
        <button
          type="button"
          className="button"
          onClick={() => dispatch(actions.ownPiecesDeleteCancelled(place))}
        >
          Keep it
        </button>
        <button
          type="button"
          className="button button-danger"
          onClick={() =>
            dispatch(actions.ownPiecesDeleteConfirmed(piece.id, place))
          }
        >
          Delete
        </button>
      </span>
    </li>
  );
}

/** The ⋯ menu of one of the user's own pieces; nothing for a built-in piece. */
export function OwnPieceRowActions({
  own,
  piece,
  place,
}: {
  own: Model;
  piece: Piece.Piece;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (Piece.isBuiltIn(piece)) return null;
  return (
    <OwnPieceMenu
      id={piece.id}
      title={piece.title}
      isOpen={own.openMenu === piece.id}
      onToggle={() => dispatch(actions.ownPiecesMenuToggled(piece.id, place))}
      onEdit={() => dispatch(actions.ownPiecesEditPressed(piece, place))}
      onDelete={() => dispatch(actions.ownPiecesDeletePressed(piece.id, place))}
    />
  );
}

/** The note about the assistant that one of the user's own pieces shows, if any. */
export function OwnPieceRowNotes({
  session,
  piece,
  place,
}: {
  session: Session.Session;
  piece: Piece.Piece;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (Piece.isBuiltIn(piece)) return null;
  const found = noteFor(session, piece);
  switch (found.kind) {
    case "NoNote":
      return null;
    case "Filling":
      return <Note>The assistant is filling in the details…</Note>;
    case "CouldNotFill":
      return (
        <Note>
          The assistant could not fill in the details.
          {found.canRetry ? (
            <NoteButton
              label="Try again"
              onClick={() =>
                dispatch(actions.ownPiecesRetryPressed(piece.id, place))
              }
            />
          ) : null}
        </Note>
      );
    case "NeedsReview":
      return (
        <Note>
          Some details filled in by the assistant.
          <NoteButton
            label="Review"
            onClick={() => dispatch(actions.ownPiecesEditPressed(piece, place))}
          />
        </Note>
      );
  }
}

function noteFor(session: Session.Session, piece: Piece.Piece): RowNote.Note {
  return RowNote.which({
    assistantReady: Assistant.isReady(session.data.settings.assistant),
    status: Session.assistantStatus(piece.id, session),
    hasFilledDetails: piece.filledByAssistant.length > 0,
  });
}

function NoteButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="button button-quiet" onClick={onClick}>
      {label}
    </button>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="assistant-note piece-row-note" role="status">
      {children}
    </p>
  );
}
