import * as Composer from "#state/library/composer.ts";
import { search } from "#state/page/composerPicker.ts";
import { accessibleName, thousands } from "#state/page/libraryFilterChip.ts";
import * as Aria from "#state/ui/aria.ts";

/** A search field over every composer from A to Z, each with their count. A composer with no matching pieces is dimmed. */
export function ComposerPicker({
  onSearch,
  onChoose,
  typed,
  selected,
  composers,
}: {
  onSearch: (typed: string) => void;
  onChoose: (composer: string) => void;
  typed: string;
  selected: string | undefined;
  composers: readonly (readonly [string, number])[];
}) {
  return (
    <div className="composer-picker">
      <input
        type="search"
        className="composer-picker-search"
        placeholder="Search composers"
        aria-label="Search composers"
        value={typed}
        onChange={(event) => onSearch(event.currentTarget.value)}
      />
      <ul className="composer-picker-list" aria-label="Composers from A to Z">
        {search(typed, composers).map(([composer, count]) => (
          <ComposerPickerEntry
            key={composer}
            onChoose={onChoose}
            selected={selected}
            composer={composer}
            count={count}
          />
        ))}
      </ul>
    </div>
  );
}

function ComposerPickerEntry({
  onChoose,
  selected,
  composer,
  count,
}: {
  onChoose: (composer: string) => void;
  selected: string | undefined;
  composer: string;
  count: number;
}) {
  const isSelected = selected === composer;
  return (
    <li>
      <button
        type="button"
        className="composer-picker-entry"
        {...Aria.pressed(isSelected)}
        disabled={count === 0 && !isSelected}
        onClick={() => onChoose(composer)}
        aria-label={accessibleName(Composer.listed(composer), count)}
      >
        <span>{Composer.listed(composer)}</span>
        <span className="filter-count">{thousands(count)}</span>
      </button>
    </li>
  );
}
