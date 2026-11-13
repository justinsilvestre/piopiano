import type { Model } from "#state/page/ownPieces.ts";
import type { Place } from "#state/page/ownPiecesActions.ts";
import * as Session from "#state/session.ts";
import { EditDetailsDialog } from "#view/page/EditDetailsDialog.tsx";

/** The edit details dialog, while a piece is being edited. */
export function OwnPiecesDialog({
  session,
  model,
  place,
}: {
  session: Session.Session;
  model: Model;
  place: Place;
}) {
  const form = model.editing;
  if (form === undefined) return null;
  const piece = Session.findPiece(form.id, session);
  if (piece === undefined) return null;
  return (
    <EditDetailsDialog
      session={session}
      piece={piece}
      form={form}
      place={place}
    />
  );
}
