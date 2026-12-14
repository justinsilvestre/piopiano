/**
 * The Library: every piece, built in and the user's own, narrowed and ordered by the query in the URL.
 * The user's own pieces can be added, edited, and deleted here; built-in pieces cannot.
 */
import { actions } from "#state/app/appAction.ts";
import * as Facets from "#state/library/facets.ts";
import * as Sort from "#state/library/sort.ts";
import type { Model } from "#state/page/library.ts";
import * as PieceRow from "#state/page/libraryPieceRow.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Session from "#state/session.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LibraryFilters } from "#view/page/LibraryFilters.tsx";
import { LibraryList } from "#view/page/LibraryList.tsx";
import { LibraryNoResults } from "#view/page/LibraryNoResults.tsx";
import { LibraryToolbar } from "#view/page/LibraryToolbar.tsx";
import { OwnPiecesDialog } from "#view/page/OwnPieces.tsx";

export function Library({
  session,
  query,
  model,
}: {
  session: Session.Session;
  query: LibraryQuery;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const library = Session.pieces(session);
  const grades = Session.pieceGrades(session);
  const index = Facets.index(session.collections, grades, library);
  const matching = Facets.matching(query.selection, index);
  const counts = Facets.counts(query.selection, index);
  const progress = PieceProgress.byPiece(session.data.attempts);
  return (
    <main className="page page-library">
      <h1 className="visually-hidden">Library</h1>
      <LibraryFilters
        options={{
          counts,
          summary: Facets.summary(query.selection, index),
          hiddenForUnknownGrade: Facets.hiddenForUnknownGrade(
            query.selection,
            index,
          ),
          withSourceFacet: true,
        }}
        selection={query.selection}
        model={model.filters}
        place="library"
      />
      <LibraryToolbar
        query={query}
        count={matching.length}
        isMenuOpen={model.sortMenuOpen}
      />
      {matching.length === 0 && Facets.isNarrowed(query.selection) ? (
        <LibraryNoResults
          onChoose={(selection) =>
            dispatch(actions.libraryQueryChosen({ ...query, selection }))
          }
          selection={query.selection}
          gradeCounts={counts.grades}
          relaxations={Facets.relaxations(query.selection, index)}
        />
      ) : (
        <LibraryList
          rows={{
            session,
            found: PieceRow.context(session, grades, progress, query.sort),
            model,
          }}
          query={query}
          sortLookups={Sort.lookups(
            session.collections,
            grades,
            progress,
            library,
          )}
          matching={matching}
        />
      )}
      <OwnPiecesDialog session={session} model={model.own} place="library" />
    </main>
  );
}
