/** A facet's chips and the options under them, as wide screens and phones both show them. */
import { map2 } from "#core/list.ts";
import { actions } from "#state/app/appAction.ts";
import type { Counts, Facet, Selection } from "#state/library/facets.ts";
import * as ComposerPicker from "#state/page/composerPicker.ts";
import * as Chip from "#state/page/libraryFilterChip.ts";
import type { Place } from "#state/page/libraryFiltersActions.ts";
import { commonComposers } from "#state/page/libraryFiltersFacet.ts";
import type { Options } from "#state/page/libraryFiltersModel.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** A facet's chips with their counts. The composer chips are the most common composers, with a selected composer outside them at the end. */
export function LibraryFiltersFacetChips({
  options,
  selection,
  facet,
  place,
}: {
  options: Options;
  selection: Selection;
  facet: Facet;
  place: Place;
}) {
  if (facet === "ComposerFacet") {
    const common = ComposerPicker.common(
      commonComposers,
      selection.composer,
      options.counts.composers,
    );
    const labels = Chip.composerLabels(common.map(([composer]) => composer));
    return map2(
      ([composer, count], name) => (
        <ChipButton
          key={composer}
          selection={selection}
          chip={{ kind: "ComposerChip", value: composer }}
          name={name}
          count={count}
          place={place}
        />
      ),
      common,
      labels,
    );
  }
  return chipsOf(facet, options.counts).map(([chip, count]) => (
    <ChipButton
      key={Chip.label(chip)}
      selection={selection}
      chip={chip}
      name={Chip.label(chip)}
      count={count}
      place={place}
    />
  ));
}

/** A chip that selects in place. A chip that would leave nothing is dimmed and cannot be pressed, unless it is selected. "All" has no count. */
function ChipButton({
  selection,
  chip,
  name,
  count,
  place,
}: {
  selection: Selection;
  chip: Chip.Chip;
  name: string;
  count: number | undefined;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  const isSelected = Chip.isChosen(chip, selection);
  const common = {
    type: "button",
    className: "filter-chip",
    ...Aria.pressed(isSelected),
    disabled: count === 0 && !isSelected,
    onClick: () => dispatch(actions.libraryFiltersChipPressed(chip, place)),
  } as const;
  if (count === undefined) return <button {...common}>{name}</button>;
  return (
    <button {...common} aria-label={Chip.accessibleName(name, count)}>
      {name}
      <span className="filter-count">{Chip.thousands(count)}</span>
    </button>
  );
}

function chipsOf(
  facet: Facet,
  counts: Counts,
): readonly (readonly [Chip.Chip, number | undefined])[] {
  switch (facet) {
    case "SourceFacet":
      return counts.sources.map(([source, count]) => [
        { kind: "SourceChip", value: source },
        source === undefined ? undefined : count,
      ]);
    case "GradeFacet":
      return counts.grades.map(([grade, count]) => [
        { kind: "GradeChip", value: grade },
        count,
      ]);
    case "PeriodFacet":
      return counts.periods.map(([period, count]) => [
        { kind: "PeriodChip", value: period },
        count,
      ]);
    case "GenreFacet":
      return counts.genres.map(([genre, count]) => [
        { kind: "GenreChip", value: genre },
        count,
      ]);
    case "ComposerFacet":
      return [];
  }
}

/** What sits under a facet's chips: for the grade, the option to leave out pieces with harder passages and the note about pieces whose grade is not known. */
export function LibraryFiltersFacetExtras({
  options,
  selection,
  facet,
  place,
}: {
  options: Options;
  selection: Selection;
  facet: Facet;
  place: Place;
}) {
  if (facet !== "GradeFacet") return null;
  return (
    <>
      <HarderPassagesCheckbox selection={selection} place={place} />
      <UnknownGradeNote hidden={options.hiddenForUnknownGrade} />
    </>
  );
}

function HarderPassagesCheckbox({
  selection,
  place,
}: {
  selection: Selection;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (selection.grade === undefined) return null;
  return (
    <label className="checkbox filter-option">
      <input
        type="checkbox"
        checked={selection.leaveOutHarderPassages}
        onChange={(event) =>
          dispatch(
            actions.libraryFiltersHarderPassagesChecked(
              event.currentTarget.checked,
              place,
            ),
          )
        }
      />
      Leave out pieces with harder passages
    </label>
  );
}

function UnknownGradeNote({ hidden }: { hidden: number }) {
  if (hidden === 0) return null;
  return (
    <p className="filter-note" role="status">
      {hidden === 1
        ? "1 of your own pieces is not shown because its grade has not been worked out yet."
        : `${Chip.thousands(hidden)} of your own pieces are not shown because their grade has not been worked out yet.`}
    </p>
  );
}
