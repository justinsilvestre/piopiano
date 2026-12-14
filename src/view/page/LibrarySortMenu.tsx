/** The menu that chooses the order of the library's list, also used on a collection's page. */
import * as Sort from "#state/library/sort.ts";
import { menuId, sortLabel } from "#state/page/librarySortMenu.ts";
import * as Aria from "#state/ui/aria.ts";

export function LibrarySortMenu({
  onToggle,
  onChoose,
  current,
  withOwnPieces,
  isOpen,
}: {
  onToggle: () => void;
  onChoose: (sort: Sort.Sort) => void;
  current: Sort.Sort;
  withOwnPieces: boolean;
  isOpen: boolean;
}) {
  return (
    <div id={menuId} className="library-sort">
      <button
        type="button"
        className="library-sort-button"
        {...Aria.expanded(isOpen)}
        aria-haspopup="menu"
        onClick={onToggle}
      >
        <span className="library-sort-prefix">Sort: </span>
        {sortLabel(current)}
        <span className="icon icon-chevron" aria-hidden="true" />
      </button>
      {isOpen ? (
        <div className="library-sort-menu" role="menu" aria-label="Sort">
          {Sort.offered(withOwnPieces, current).map((sort) => (
            <Option
              key={sort}
              onChoose={onChoose}
              current={current}
              sort={sort}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Option({
  onChoose,
  current,
  sort,
}: {
  onChoose: (sort: Sort.Sort) => void;
  current: Sort.Sort;
  sort: Sort.Sort;
}) {
  return (
    <button
      type="button"
      className="library-sort-option"
      // biome-ignore lint/a11y/useAriaPropsForRole: Aria.checked supplies aria-checked
      role="menuitemradio"
      {...Aria.checked(sort === current)}
      onClick={() => onChoose(sort)}
    >
      {sortLabel(sort)}
    </button>
  );
}
