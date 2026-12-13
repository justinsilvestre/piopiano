/**
 * What the library shows when a typed search, with the chosen chips, matches nothing: why, nearby searches that do match,
 * and, with search text, an offer to add the piece.
 */
import { actions } from "#state/app/appAction.ts";
import type { Condition, Selection } from "#state/library/facets.ts";
import * as Facets from "#state/library/facets.ts";
import {
  explanation,
  relaxationLabel,
  startHint,
} from "#state/page/libraryNoResults.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/**
 * `gradeCounts` are the counts on the grade chips, which leave the chosen grade out of account.
 * `relaxations` pair each condition with the number of pieces that match once it is dropped.
 */
export function LibraryNoResults({
  onChoose,
  selection,
  gradeCounts,
  relaxations,
}: {
  onChoose: (selection: Selection) => void;
  selection: Selection;
  gradeCounts: readonly (readonly [number, number])[];
  relaxations: readonly (readonly [Condition, number])[];
}) {
  const hint = startHint(selection, gradeCounts);
  return (
    <div className="library-no-results">
      <h2>No pieces match</h2>
      <p className="library-no-results-why">
        {[explanation(selection), ...(hint === undefined ? [] : [hint])].join(
          " ",
        )}
      </p>
      <ul className="library-no-results-options" aria-label="Nearby searches">
        {relaxations
          .filter(([, count]) => count > 0)
          .map(([condition, count]) => (
            <Option
              key={relaxationLabel(selection, condition)}
              onChoose={onChoose}
              selection={selection}
              condition={condition}
              count={count}
            />
          ))}
      </ul>
      {selection.search.trim() === "" ? null : <AddOffer />}
    </div>
  );
}

function AddOffer() {
  const dispatch = useAppDispatch();
  return (
    <p className="library-no-results-own">
      Have a score of this piece?
      <button
        type="button"
        className="button"
        onClick={() => dispatch(actions.libraryImportPressed())}
      >
        Add pieces
      </button>
    </p>
  );
}

function Option({
  onChoose,
  selection,
  condition,
  count,
}: {
  onChoose: (selection: Selection) => void;
  selection: Selection;
  condition: Condition;
  count: number;
}) {
  return (
    <li>
      <button
        type="button"
        className="library-no-results-option"
        onClick={() => onChoose(Facets.relax(condition, selection))}
      >
        <span>{relaxationLabel(selection, condition)}</span>
        <span className="library-no-results-count">
          {Format.quantity(count, "piece", "pieces")}
        </span>
      </button>
    </li>
  );
}
