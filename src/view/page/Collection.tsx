/**
 * A built-in collection's page: its title, credit, grade range, progress, and description, then its pieces under the same chips and sort as the library.
 * The chips and sort live in the URL, so they arrive with the link from the library.
 */
import { filterMap } from "#core/list.ts";
import { actions } from "#state/app/appAction.ts";
import * as LibraryCollection from "#state/library/collection.ts";
import * as Facets from "#state/library/facets.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Credit } from "#state/library/sort.ts";
import * as Sort from "#state/library/sort.ts";
import * as CollectionPage from "#state/page/collection.ts";
import { gradeRange, progressText } from "#state/page/libraryCollectionCard.ts";
import * as PieceRow from "#state/page/libraryPieceRow.ts";
import * as PieceProgress from "#state/progress/pieceProgress.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Session from "#state/session.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LibraryCollectionCardPracticedBar } from "#view/page/LibraryCollectionCard.tsx";
import { LibraryFilters } from "#view/page/LibraryFilters.tsx";
import { LibraryPieceRow } from "#view/page/LibraryPieceRow.tsx";
import { LibrarySortMenu } from "#view/page/LibrarySortMenu.tsx";
import { ShowMore } from "#view/ui/ShowMore.tsx";

/** `libraryPath` is where the link back to the library leads. */
export function Collection({
  session,
  libraryPath,
  query,
  model,
}: {
  session: Session.Session;
  libraryPath: string;
  query: LibraryQuery;
  model: CollectionPage.Model;
}) {
  const collection = CollectionPage.find(session, model);
  if (collection === undefined)
    return (
      <main className="page">
        <h1>Not found</h1>
        <a className="button" href={libraryPath}>
          Back to the Library
        </a>
      </main>
    );
  return (
    <CollectionContent
      session={session}
      libraryPath={libraryPath}
      query={query}
      model={model}
      collection={collection}
    />
  );
}

function BackLink({ libraryPath }: { libraryPath: string }) {
  return (
    <a className="button button-quiet collection-back" href={libraryPath}>
      ← Library
    </a>
  );
}

function CollectionContent({
  session,
  libraryPath,
  query,
  model,
  collection,
}: {
  session: Session.Session;
  libraryPath: string;
  query: LibraryQuery;
  model: CollectionPage.Model;
  collection: LibraryCollection.Collection;
}) {
  const dispatch = useAppDispatch();
  const grades = Session.pieceGrades(session);
  const progress = PieceProgress.byPiece(session.data.attempts);
  const sortLookups = Sort.lookups(
    session.collections,
    grades,
    progress,
    Session.builtInPieces(session),
  );
  const present = LibraryCollection.presentPieces(
    sortLookups.piecesById,
    collection,
  );
  const index = Facets.index(session.collections, grades, present);
  const matching = Facets.matching(query.selection, index);
  const found = PieceRow.context(session, grades, progress, query.sort);
  const sharedCredit = Sort.collections(sortLookups, "SetOrder", present)[0]
    ?.sharedCredit;
  return (
    <main className="page page-collection">
      <Heading
        found={found}
        libraryPath={libraryPath}
        collection={collection}
        sharedCredit={sharedCredit}
        present={present}
      />
      <LibraryFilters
        options={{
          counts: Facets.counts(query.selection, index),
          summary: { pieces: matching.length, collections: 0 },
          hiddenForUnknownGrade: Facets.hiddenForUnknownGrade(
            query.selection,
            index,
          ),
          withSourceFacet: false,
        }}
        selection={query.selection}
        model={model.filters}
        place="collection"
      />
      <div className="collection-toolbar">
        <LibrarySortMenu
          onToggle={() => dispatch(actions.collectionSortMenuToggled())}
          onChoose={(sort) =>
            dispatch(actions.collectionQueryChosen({ ...query, sort }))
          }
          current={query.sort}
          withOwnPieces={false}
          isOpen={model.sortMenuOpen}
        />
      </div>
      {matching.length === 0 && Facets.isNarrowed(query.selection) ? (
        <NoMatches query={query} />
      ) : (
        <PieceList
          found={found}
          query={query}
          model={model}
          collection={collection}
          sharedCredit={sharedCredit}
          sorted={Sort.pieces(sortLookups, query.sort, matching)}
        />
      )}
    </main>
  );
}

function Heading({
  found,
  libraryPath,
  collection,
  sharedCredit,
  present,
}: {
  found: PieceRow.Context;
  libraryPath: string;
  collection: LibraryCollection.Collection;
  sharedCredit: Credit | undefined;
  present: readonly Piece[];
}) {
  const tally = {
    total: present.length,
    matching: present.length,
    practiced: present.filter((piece) => found.progress.has(piece.id)).length,
  };
  const gradeText = gradeRange(
    filterMap((pieceId) => found.grades.get(pieceId)?.grade, collection.pieces),
  );
  return (
    <header className="collection-header">
      <BackLink libraryPath={libraryPath} />
      <h1 className="collection-title">{collection.title}</h1>
      {sharedCredit === undefined ? null : (
        <p className="collection-credit">
          {CollectionPage.creditText(sharedCredit)}
        </p>
      )}
      <p className="collection-progress">
        {filterMap(
          (text) => text,
          [gradeText, progressText(false, tally)],
        ).join(" · ")}
        <LibraryCollectionCardPracticedBar narrowed={false} tally={tally} />
      </p>
      {collection.description === "" ? null : (
        <p className="collection-description">{collection.description}</p>
      )}
    </header>
  );
}

function PieceList({
  found,
  query,
  model,
  collection,
  sharedCredit,
  sorted,
}: {
  found: PieceRow.Context;
  query: LibraryQuery;
  model: CollectionPage.Model;
  collection: LibraryCollection.Collection;
  sharedCredit: Credit | undefined;
  sorted: readonly Piece[];
}) {
  const dispatch = useAppDispatch();
  const shown =
    CollectionPage.piecesPerPage * CollectionPage.pagesShown(query, model);
  const positions = setPositions(collection);
  return (
    <div className="library-list">
      <ul className="piece-rows" aria-label={`Pieces in ${collection.title}`}>
        {sorted.slice(0, shown).map((piece) => (
          <LibraryPieceRow
            key={piece.id}
            found={found}
            shown={{
              number: positions.get(piece.id),
              withComposer: sharedCredit === undefined,
              withCollection: false,
              actions: [],
              notes: [],
            }}
            piece={piece}
          />
        ))}
      </ul>
      <ShowMore
        onPress={() => dispatch(actions.collectionMorePressed(query))}
        plural="pieces"
        shown={shown}
        total={sorted.length}
      />
    </div>
  );
}

function setPositions(
  collection: LibraryCollection.Collection,
): ReadonlyMap<string, number> {
  return new Map(
    collection.pieces.map((pieceId, position) => [pieceId, position + 1]),
  );
}

function NoMatches({ query }: { query: LibraryQuery }) {
  const dispatch = useAppDispatch();
  return (
    <div className="collection-no-matches">
      <p>No pieces in this collection match.</p>
      <button
        type="button"
        className="button"
        onClick={() =>
          dispatch(
            actions.collectionQueryChosen({
              ...query,
              selection: Facets.none,
            }),
          )
        }
      >
        Clear all
      </button>
    </div>
  );
}
