/** The library's list, as collections, led by the user's own pieces, or as pieces, a page at a time. */
import type { ReactNode } from "react";
import { actions } from "#state/app/appAction.ts";
import * as Facets from "#state/library/facets.ts";
import * as Piece from "#state/library/piece.ts";
import * as Sort from "#state/library/sort.ts";
import { progressText } from "#state/page/libraryCollectionCard.ts";
import { pagesShown } from "#state/page/libraryModel.ts";
import type { Rows } from "#state/page/libraryRows.ts";
import type { LibraryQuery } from "#state/route.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  LibraryCollectionCard,
  LibraryCollectionCardPracticedBar,
} from "#view/page/LibraryCollectionCard.tsx";
import { LibraryRowsRow } from "#view/page/LibraryRows.tsx";
import { ShowMore } from "#view/ui/ShowMore.tsx";

const collectionsPerPage = 10;

const piecesPerPage = 50;

const previewCount = 3;

const invitation =
  "Add MusicXML files (.musicxml, .xml, or .mxl) from notation software, scanning apps, or sheet music shops. They stay on this device.";

/** Lists the matching pieces in the query's view and sort. */
export function LibraryList({
  rows,
  query,
  sortLookups,
  matching,
}: {
  rows: Rows;
  query: LibraryQuery;
  sortLookups: Sort.Lookups;
  matching: readonly Piece.Piece[];
}) {
  switch (query.view) {
    case "CollectionsView":
      return (
        <div className="library-list">
          <YoursGroup
            rows={rows}
            query={query}
            sorted={Sort.pieces(
              sortLookups,
              query.sort,
              matching.filter((piece) => !Piece.isBuiltIn(piece)),
            )}
          />
          <Collections
            rows={rows}
            query={query}
            groups={Sort.collections(sortLookups, query.sort, matching)}
          />
        </div>
      );
    case "PiecesView":
      return (
        <Pieces
          rows={rows}
          query={query}
          sorted={Sort.pieces(sortLookups, query.sort, matching)}
        />
      );
  }
}

function Collections({
  rows,
  query,
  groups,
}: {
  rows: Rows;
  query: LibraryQuery;
  groups: readonly Sort.Group[];
}) {
  const dispatch = useAppDispatch();
  const shown = collectionsPerPage * pagesShown(query, rows.model);
  return (
    <>
      {groups.slice(0, shown).map((group) => (
        <LibraryCollectionCard
          key={group.collection.id}
          found={rows.found}
          query={query}
          group={group}
        />
      ))}
      <ShowMore
        onPress={() => dispatch(actions.libraryMorePressed(query))}
        plural="collections"
        shown={shown}
        total={groups.length}
      />
    </>
  );
}

function Pieces({
  rows,
  query,
  sorted,
}: {
  rows: Rows;
  query: LibraryQuery;
  sorted: readonly Piece.Piece[];
}) {
  const dispatch = useAppDispatch();
  const shown = piecesPerPage * pagesShown(query, rows.model);
  return (
    <div className="library-list">
      {query.selection.source === "Yours" ? (
        <div className="library-list-add">
          <AddButton />
        </div>
      ) : null}
      <ul className="piece-rows" aria-label="Pieces">
        {sorted.slice(0, shown).map((piece) => (
          <LibraryRowsRow
            key={piece.id}
            rows={rows}
            withCollection={true}
            piece={piece}
          />
        ))}
      </ul>
      <ShowMore
        onPress={() => dispatch(actions.libraryMorePressed(query))}
        plural="pieces"
        shown={shown}
        total={sorted.length}
      />
    </div>
  );
}

/** The user's own pieces that match, as the first group. With no pieces of their own and nothing chosen, an invitation to add some. */
function YoursGroup({
  rows,
  query,
  sorted,
}: {
  rows: Rows;
  query: LibraryQuery;
  sorted: readonly Piece.Piece[];
}) {
  const dispatch = useAppDispatch();
  if (query.selection.source === "BuiltIn") return null;
  const narrowed = Facets.isNarrowed(query.selection);
  if (rows.session.data.pieces.length === 0 && !narrowed)
    return (
      <YoursCard progress={null}>
        <p className="collection-card-description">{invitation}</p>
      </YoursCard>
    );
  if (sorted.length === 0) return null;
  const tally = {
    total: rows.session.data.pieces.length,
    matching: sorted.length,
    practiced: sorted.filter((piece) => rows.found.progress.has(piece.id))
      .length,
  };
  return (
    <YoursCard
      progress={
        <>
          {progressText(narrowed, tally)}
          <LibraryCollectionCardPracticedBar
            narrowed={narrowed}
            tally={tally}
          />
        </>
      }
    >
      <ul className="piece-rows" aria-label="Your pieces">
        {sorted.slice(0, previewCount).map((piece) => (
          <LibraryRowsRow
            key={piece.id}
            rows={rows}
            withCollection={false}
            piece={piece}
          />
        ))}
      </ul>
      {tally.matching > previewCount ? (
        <button
          type="button"
          className="collection-card-more"
          onClick={() => dispatch(actions.libraryQueryChosen(allYours(query)))}
        >
          {`Show all ${tally.matching}`}
        </button>
      ) : null}
    </YoursCard>
  );
}

function YoursCard({
  progress,
  children,
}: {
  progress: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="collection-card collection-card-yours"
      aria-label="Your pieces"
    >
      <div className="collection-card-heading">
        <h2 className="collection-card-title">Your pieces</h2>
        <span className="collection-card-progress">{progress}</span>
        <AddButton />
      </div>
      {children}
    </section>
  );
}

function allYours(query: LibraryQuery): LibraryQuery {
  return {
    ...query,
    selection: { ...query.selection, source: "Yours" },
    view: "PiecesView",
  };
}

function AddButton() {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button button-primary"
      onClick={() => dispatch(actions.libraryImportPressed())}
    >
      Add pieces
    </button>
  );
}
