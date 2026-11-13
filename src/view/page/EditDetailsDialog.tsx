import { actions } from "#state/app/appAction.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Model } from "#state/page/libraryDetails.ts";
import type { Place } from "#state/page/libraryDetailsActions.ts";
import type { Session } from "#state/session.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LibraryDetails } from "#view/page/LibraryDetails.tsx";

/** The modal dialog for editing a piece's details. Escape or a press on the backdrop cancels. */
export function EditDetailsDialog({
  session,
  piece,
  form,
  place,
}: {
  session: Session;
  piece: Piece;
  form: Model;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="dialog-backdrop">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the backdrop is a mouse shortcut; Escape cancels from the keyboard */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape cancels from the keyboard */}
      <div
        className="dialog-scrim"
        onClick={() => dispatch(actions.libraryDetailsCancelled(place))}
      />
      <div
        className="dialog edit-details-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-details-heading"
      >
        <h2 id="edit-details-heading">Edit details</h2>
        <LibraryDetails
          session={session}
          piece={piece}
          model={form}
          place={place}
        />
      </div>
    </div>
  );
}
