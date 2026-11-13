/**
 * The library's filter chips: a row of chips per facet on wide screens, and on phones a row of facet buttons that each open a bottom sheet.
 * Both layouts are rendered; the style sheet shows one of them by the width of the screen.
 */
import { actions } from "#state/app/appAction.ts";
import type { Facet, Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import * as Chip from "#state/page/libraryFilterChip.ts";
import type { Place } from "#state/page/libraryFiltersActions.ts";
import { commonComposers } from "#state/page/libraryFiltersFacet.ts";
import type { Model, Options } from "#state/page/libraryFiltersModel.ts";
import { composerListId } from "#state/page/libraryFiltersModel.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ComposerPicker } from "#view/page/ComposerPicker.tsx";
import {
  LibraryFiltersFacetChips,
  LibraryFiltersFacetExtras,
} from "#view/page/LibraryFiltersFacet.tsx";
import {
  LibraryFiltersSheet,
  LibraryFiltersSheetBar,
} from "#view/page/LibraryFiltersSheet.tsx";

export function LibraryFiltersView({
  options,
  selection,
  model,
  place,
}: {
  options: Options;
  selection: Selection;
  model: Model;
  place: Place;
}) {
  const shownFacets = facets(options);
  return (
    <div className="library-filters">
      <div className="filter-rows">
        {shownFacets.map((facet) => (
          <FacetRow
            key={facet}
            options={options}
            selection={selection}
            model={model}
            facet={facet}
            place={place}
          />
        ))}
        <ClearAllRow options={options} selection={selection} place={place} />
      </div>
      <LibraryFiltersSheetBar
        facets={shownFacets}
        selection={selection}
        place={place}
      />
      {model.open?.kind === "Sheet" ? (
        <LibraryFiltersSheet
          options={options}
          selection={selection}
          model={model}
          facet={model.open.value}
          place={place}
        />
      ) : null}
    </div>
  );
}

function facets(options: Options): readonly Facet[] {
  if (options.withSourceFacet)
    return [
      "SourceFacet",
      "GradeFacet",
      "PeriodFacet",
      "GenreFacet",
      "ComposerFacet",
    ];
  return ["GradeFacet", "PeriodFacet", "GenreFacet", "ComposerFacet"];
}

function FacetRow({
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
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div className="filter-row" role="group" aria-label={Chip.facetName(facet)}>
      <span className="filter-row-label" aria-hidden="true">
        {Chip.facetName(facet)}
      </span>
      <div className="filter-row-body">
        <div className="filter-chips">
          <LibraryFiltersFacetChips
            options={options}
            selection={selection}
            facet={facet}
            place={place}
          />
          <ComposerList
            facet={facet}
            options={options}
            selection={selection}
            model={model}
            place={place}
          />
        </div>
        <LibraryFiltersFacetExtras
          options={options}
          selection={selection}
          facet={facet}
          place={place}
        />
      </div>
    </div>
  );
}

function ComposerList({
  facet,
  options,
  selection,
  model,
  place,
}: {
  facet: Facet;
  options: Options;
  selection: Selection;
  model: Model;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  const composers = options.counts.composers;
  if (facet !== "ComposerFacet" || composers.length <= commonComposers)
    return null;
  const isOpen = model.open?.kind === "ComposerList";
  return (
    <div id={composerListId} className="filter-popover-anchor">
      <button
        type="button"
        className="filter-chip filter-chip-more"
        {...Aria.expanded(isOpen)}
        aria-haspopup="true"
        onClick={() =>
          dispatch(actions.libraryFiltersComposerListToggled(place))
        }
      >
        {`All ${Chip.thousands(composers.length)} composers`}
      </button>
      {isOpen ? (
        <div
          className="filter-popover"
          role="dialog"
          aria-label="All composers"
        >
          <ComposerPicker
            onSearch={(typed) =>
              dispatch(
                actions.libraryFiltersComposerSearchChanged(typed, place),
              )
            }
            onChoose={(composer) =>
              dispatch(actions.libraryFiltersComposerPicked(composer, place))
            }
            typed={model.composerSearch}
            selected={selection.composer}
            composers={composers}
          />
        </div>
      ) : null}
    </div>
  );
}

function ClearAllRow({
  options,
  selection,
  place,
}: {
  options: Options;
  selection: Selection;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (!Facets.isNarrowed(selection)) return null;
  return (
    <div className="filter-summary">
      <span role="status">{Chip.summary(options.summary)}</span>
      <button
        type="button"
        className="button button-quiet"
        onClick={() => dispatch(actions.libraryFiltersClearAllPressed(place))}
      >
        Clear all
      </button>
    </div>
  );
}
