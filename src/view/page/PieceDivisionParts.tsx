import clsx from "clsx";
import type { Model } from "#state/page/piece.ts";
import * as PieceDivision from "#state/page/pieceDivision.ts";
import { rangeLabel } from "#state/page/pieceSections.ts";
import * as Session from "#state/session.ts";

/** The parts of the range being divided, each with the name its new section will get and, for a suggested part, the app's reasons. */
export function PieceDivisionParts({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const { rangePick } = model;
  if (rangePick.kind !== "Dividing") return null;
  const parts = PieceDivision.parts(
    rangePick,
    Session.sectionsForPiece(model.piece.id, session),
  );
  return (
    <ol className="division-parts" aria-label="New sections">
      {parts.map((part) => (
        <li
          key={part.first}
          className={clsx("division-part", {
            "division-part-existing": !part.isNew,
          })}
        >
          <span className="division-part-name">{part.name}</span>
          {part.suggested === undefined ? null : (
            <span className="section-range">
              {rangeLabel(part.first, part.last)}
            </span>
          )}
          <span className="division-part-note">
            {PieceDivision.notes(part).join(" · ")}
          </span>
        </li>
      ))}
    </ol>
  );
}
