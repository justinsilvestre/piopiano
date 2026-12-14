/**
 * The switch between collections and pieces, the "Add pieces" button, and the sort menu, over the library's list.
 * On phones the number of matching pieces shows beside the sort menu, and the switch and the button share a second row.
 */
import { actions } from "#state/app/appAction.ts";
import type { LibraryQuery, ListView } from "#state/route.ts";
import * as Aria from "#state/ui/aria.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { LibrarySortMenu } from "#view/page/LibrarySortMenu.tsx";
import { AddPiecesButton } from "#view/ui/AddPiecesButton.tsx";

export function LibraryToolbar({
  query,
  count,
  isMenuOpen,
}: {
  query: LibraryQuery;
  count: number;
  isMenuOpen: boolean;
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="library-toolbar">
      <span className="library-toolbar-count" aria-hidden="true">
        {Format.quantity(count, "piece", "pieces")}
      </span>
      {/* biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup */}
      <div className="library-switch" role="group" aria-label="Show as">
        <SwitchButton
          query={query}
          listView="CollectionsView"
          label="Collections"
        />
        <SwitchButton query={query} listView="PiecesView" label="Pieces" />
      </div>
      <div className="library-toolbar-add">
        <AddPiecesButton
          onPress={() => dispatch(actions.libraryImportPressed())}
        />
      </div>
      <LibrarySortMenu
        onToggle={() => dispatch(actions.librarySortMenuToggled())}
        onChoose={(sort) =>
          dispatch(actions.libraryQueryChosen({ ...query, sort }))
        }
        current={query.sort}
        withOwnPieces={query.selection.source !== "BuiltIn"}
        isOpen={isMenuOpen}
      />
    </div>
  );
}

function SwitchButton({
  query,
  listView,
  label,
}: {
  query: LibraryQuery;
  listView: ListView;
  label: string;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="library-switch-option"
      {...Aria.pressed(query.view === listView)}
      onClick={() =>
        dispatch(actions.libraryQueryChosen({ ...query, view: listView }))
      }
    >
      {label}
    </button>
  );
}
