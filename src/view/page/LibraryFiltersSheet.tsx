/** The filter chips on phones: a row of facet buttons that scrolls sideways, and the bottom sheet each one opens. */
import { actions } from "#state/app/appAction.ts";
import type { Facet, Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as Chip from "#state/page/libraryFilterChip.ts";
import type { Place } from "#state/page/libraryFiltersActions.ts";
import { commonComposers } from "#state/page/libraryFiltersFacet.ts";
import type { Model, Options } from "#state/page/libraryFiltersModel.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ComposerPicker as ComposerPickerView } from "#view/page/ComposerPicker.tsx";
import {
  LibraryFiltersFacetChips,
  LibraryFiltersFacetExtras,
} from "#view/page/LibraryFiltersFacet.tsx";

/** A button for each facet, then Clear all once anything is chosen. */
export function LibraryFiltersSheetBar({
  facets,
  selection,
  place,
}: {
  facets: readonly Facet[];
  selection: Selection;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div className="filter-bar" role="group" aria-label="Filters">
      {facets.map((facet) => (
        <FacetButton
          key={facet}
          selection={selection}
          facet={facet}
          place={place}
        />
      ))}
      {Facets.isNarrowed(selection) ? (
        <button
          type="button"
          className="button button-quiet filter-bar-clear"
          onClick={() => dispatch(actions.libraryFiltersClearAllPressed(place))}
        >
          Clear all
        </button>
      ) : null}
    </div>
  );
}

function FacetButton({
  selection,
  facet,
  place,
}: {
  selection: Selection;
  facet: Facet;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  const name = Chip.facetLabel(facet, selection);
  const open = () => dispatch(actions.libraryFiltersSheetOpened(facet, place));
  if (!Chip.hasChoice(facet, selection))
    return (
      <button
        type="button"
        className="filter-facet"
        aria-haspopup="dialog"
        onClick={open}
      >
        {name}
        <span className="icon icon-chevron" aria-hidden="true" />
      </button>
    );
  return (
    <span className="filter-facet filter-facet-chosen">
      <button
        type="button"
        className="filter-facet-open"
        aria-haspopup="dialog"
        onClick={open}
      >
        {name}
      </button>
      <button
        type="button"
        className="filter-facet-clear"
        aria-label={`Clear ${Chip.facetName(facet).toLowerCase()}`}
        onClick={() =>
          dispatch(actions.libraryFiltersFacetCleared(facet, place))
        }
      >
        ×
      </button>
    </span>
  );
}

/** The bottom sheet for a facet, over a backdrop that closes it when tapped. */
export function LibraryFiltersSheet({
  options,
  selection,
  model,
  facet,
  place,
}: {
  options: Options;
  selection: Selection;
  model: Model;
  facet: Facet;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  const close = () => dispatch(actions.libraryFiltersClosed(place));
  return (
    <div className="filter-sheet-layer">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the backdrop closes the sheet when tapped, as in the original markup */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes the sheet */}
      <div className="filter-sheet-backdrop" onClick={close} />
      <div
        className="filter-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-sheet-title"
        onTouchStart={(event) => {
          const touch = event.changedTouches[0];
          if (touch)
            dispatch(actions.libraryFiltersSwipeStarted(touch.clientY, place));
        }}
        onTouchEnd={(event) => {
          const touch = event.changedTouches[0];
          if (touch)
            dispatch(actions.libraryFiltersSwipeEnded(touch.clientY, place));
        }}
      >
        <div className="filter-sheet-grab" aria-hidden="true" />
        <Heading selection={selection} facet={facet} place={place} />
        <div className="filter-chips">
          <LibraryFiltersFacetChips
            options={options}
            selection={selection}
            facet={facet}
            place={place}
          />
        </div>
        <LibraryFiltersFacetExtras
          options={options}
          selection={selection}
          facet={facet}
          place={place}
        />
        <ComposerSearch
          options={options}
          selection={selection}
          model={model}
          facet={facet}
          place={place}
        />
        <button
          type="button"
          className="button button-primary filter-sheet-show"
          onClick={close}
        >
          {Chip.showLabel(options.summary.pieces)}
        </button>
      </div>
    </div>
  );
}

function Heading({
  selection,
  facet,
  place,
}: {
  selection: Selection;
  facet: Facet;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="filter-sheet-heading">
      <h2 id="filter-sheet-title">{Chip.facetName(facet)}</h2>
      {Chip.hasChoice(facet, selection) ? (
        <button
          type="button"
          className="button button-quiet"
          onClick={() =>
            dispatch(actions.libraryFiltersFacetCleared(facet, place))
          }
        >
          Clear
        </button>
      ) : null}
    </div>
  );
}

function ComposerSearch({
  options,
  selection,
  model,
  facet,
  place,
}: {
  options: Options;
  selection: Selection;
  model: Model;
  facet: Facet;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (
    facet !== "ComposerFacet" ||
    options.counts.composers.length <= commonComposers
  )
    return null;
  return (
    <ComposerPickerView
      onSearch={(typed) =>
        dispatch(actions.libraryFiltersComposerSearchChanged(typed, place))
      }
      onChoose={(composer) =>
        dispatch(actions.libraryFiltersComposerPicked(composer, place))
      }
      typed={model.composerSearch}
      selected={selection.composer}
      composers={options.counts.composers}
    />
  );
}
