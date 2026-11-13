/** A collection in the library's list: its heading with genres, grade range, and progress, its description, and a preview of its first matching pieces in the current sort. */
import { filterMap } from "#core/list.ts";
import * as Facets from "#state/library/facets.ts";
import type { Credit, Group } from "#state/library/sort.ts";
import {
  genresText,
  gradeRange,
  moreText,
  previewCount,
  progressText,
  type Tally,
} from "#state/page/libraryCollectionCard.ts";
import type { Context } from "#state/page/libraryPieceRow.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Route from "#state/route.ts";
import { LibraryPiecePreview } from "#view/page/LibraryPiecePreview.tsx";

export function LibraryCollectionCard({
  found,
  query,
  group,
}: {
  found: Context;
  query: LibraryQuery;
  group: Group;
}) {
  const narrowed = Facets.isNarrowed(query.selection);
  const tally = {
    total: group.total,
    matching: group.pieces.length,
    practiced: group.practiced,
  } satisfies Tally;
  const link = Route.toPath({
    kind: "CollectionRoute",
    id: group.collection.id,
    query: { ...query, view: "CollectionsView" },
  });
  const gradeText = gradeRange(
    filterMap(
      (pieceId) => found.grades.get(pieceId)?.grade,
      group.collection.pieces,
    ),
  );
  return (
    <section className="collection-card" aria-label={group.collection.title}>
      <div className="collection-card-heading">
        <h2 className="collection-card-title">
          <a href={link}>{group.collection.title}</a>
          <CreditSpan shared={group.sharedCredit} />
        </h2>
        <span className="collection-card-progress">
          {filterMap(
            (text) => text,
            [
              genresText(group.genres),
              gradeText,
              progressText(narrowed, tally),
            ],
          ).join(" · ")}
          <LibraryCollectionCardPracticedBar
            narrowed={narrowed}
            tally={tally}
          />
        </span>
      </div>
      {group.collection.description === "" ? null : (
        <p className="collection-card-description">
          {group.collection.description}
        </p>
      )}
      <ul
        className="piece-previews"
        aria-label={`Pieces in ${group.collection.title}`}
      >
        {group.pieces.slice(0, previewCount).map((piece) => (
          <LibraryPiecePreview
            key={piece.id}
            found={found}
            withComposer={group.sharedCredit === undefined}
            piece={piece}
          />
        ))}
      </ul>
      <a className="collection-card-more" href={link}>
        {moreText(narrowed, tally, Math.min(previewCount, tally.matching))}
      </a>
    </section>
  );
}

function CreditSpan({ shared }: { shared: Credit | undefined }) {
  if (shared === undefined) return null;
  return (
    <span className="collection-card-credit">
      {shared.kind === "ComposedBy"
        ? ` · ${shared.value}`
        : ` · arr. ${shared.value}`}
    </span>
  );
}

/** A small bar showing the share of pieces practiced, out of the matching pieces when chips are chosen. Nothing shows before any are practiced. */
export function LibraryCollectionCardPracticedBar({
  narrowed,
  tally,
}: {
  narrowed: boolean;
  tally: Tally;
}) {
  const outOf = narrowed ? tally.matching : tally.total;
  if (tally.practiced === 0 || outOf === 0) return null;
  return (
    <span className="practiced-bar" aria-hidden="true">
      <span style={{ width: `${(100 * tally.practiced) / outOf}%` }} />
    </span>
  );
}
