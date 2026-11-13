import { filterMap } from "#core/list.ts";
import { actions } from "#state/app/appAction.ts";
import type { Collection } from "#state/library/collection.ts";
import { featured } from "#state/page/homeWelcome.ts";
import * as CollectionCard from "#state/page/libraryCollectionCard.ts";
import * as Route from "#state/route.ts";
import type { Session } from "#state/session.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** Home on a first visit, before anything is added, opened, or practiced: two ways in, a built-in collection or the user's own files. */
export function HomeWelcome({
  session,
  grades,
}: {
  session: Session;
  grades: ReadonlyMap<string, PieceGrade>;
}) {
  const dispatch = useAppDispatch();
  return (
    <section className="home-welcome" aria-labelledby="home-welcome-heading">
      <h2 id="home-welcome-heading" className="home-welcome-title">
        Welcome to Piopiano
      </h2>
      <p className="home-welcome-intro">
        Pick a piece and Piopiano shows the score and waits for each note as you
        play it. Pieces you practice show up here.
      </p>
      <div className="home-welcome-panels">
        <div className="home-welcome-panel">
          <h3>Start with a built-in piece</h3>
          <p className="home-welcome-note">
            Public-domain pieces, from first steps to concert repertoire.
          </p>
          {featured(session.collections).map((collection) => (
            <CollectionLink
              key={collection.id}
              grades={grades}
              collection={collection}
            />
          ))}
          <a
            className="home-welcome-browse"
            href={Route.toPath({
              kind: "LibraryRoute",
              ...Route.defaultQuery,
            })}
          >
            Browse the library
          </a>
        </div>
        <div className="home-welcome-panel">
          <h3>Add your own</h3>
          <p className="home-welcome-note">
            Export a score from your notation app as MusicXML (.musicxml, .xml,
            or .mxl).
          </p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => dispatch(actions.homeImportPressed())}
          >
            Choose MusicXML files
          </button>
        </div>
      </div>
    </section>
  );
}

function CollectionLink({
  grades,
  collection,
}: {
  grades: ReadonlyMap<string, PieceGrade>;
  collection: Collection;
}) {
  const range = CollectionCard.gradeRange(
    filterMap((pieceId) => grades.get(pieceId)?.grade, collection.pieces),
  );
  return (
    <a
      className="home-welcome-collection"
      href={Route.toPath({
        kind: "CollectionRoute",
        id: collection.id,
        query: Route.defaultQuery,
      })}
    >
      <span className="home-welcome-collection-title">{collection.title}</span>
      <span className="home-welcome-note">
        {[
          Format.quantity(collection.pieces.length, "piece", "pieces"),
          ...(range === undefined ? [] : [range]),
        ].join(" · ")}
      </span>
    </a>
  );
}
