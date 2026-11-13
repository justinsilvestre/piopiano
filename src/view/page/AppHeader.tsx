import { actions } from "#state/app/appAction.ts";
import type * as Midi from "#state/midi.ts";
import { currentMarks, type Place } from "#state/page/appHeader.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Route from "#state/route.ts";
import type { State as BadgeState } from "#state/ui/instrumentBadge.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { InstrumentBadge } from "#view/ui/InstrumentBadge.tsx";

/**
 * The header of Home, the Library, and a collection's page.
 * `libraryQuery` is the query the Library was last shown with, which the Library tab returns to.
 */
export function AppHeader({
  midi,
  badge,
  place,
  libraryQuery,
}: {
  midi: Midi.State;
  badge: BadgeState;
  place: Place;
  libraryQuery: LibraryQuery;
}) {
  return (
    <header className="app-header">
      <a className="app-brand" href="/">
        <span className="app-brand-accent">pio</span>piano
      </a>
      <Tabs place={place} libraryQuery={libraryQuery} />
      <SearchField
        search={place === "AtLibrary" ? libraryQuery.selection.search : ""}
      />
      <InstrumentBadge midi={midi} state={badge} />
      {/* biome-ignore lint/a11y/useAnchorContent: the link is named by its aria-label */}
      <a
        className="app-settings"
        href="/settings"
        title="Settings"
        aria-label="Settings"
      >
        <span className="icon icon-gear" aria-hidden="true" />
      </a>
    </header>
  );
}

function Tabs({
  place,
  libraryQuery,
}: {
  place: Place;
  libraryQuery: LibraryQuery;
}) {
  const [atHome, atLibrary] = currentMarks(place);
  return (
    <nav className="app-tabs" aria-label="Views">
      <Tab path="/" name="Home" marking={atHome} />
      <Tab
        path={Route.toPath({ kind: "LibraryRoute", ...libraryQuery })}
        name="Library"
        marking={atLibrary}
      />
    </nav>
  );
}

function Tab({
  path,
  name,
  marking,
}: {
  path: string;
  name: string;
  marking: string | undefined;
}) {
  return (
    <a className="app-tab" href={path} aria-current={marking as "page"}>
      {name}
    </a>
  );
}

function SearchField({ search }: { search: string }) {
  const dispatch = useAppDispatch();
  return (
    <input
      className="app-search"
      type="search"
      placeholder="Search titles and composers"
      aria-label="Search titles and composers"
      value={search}
      onChange={(event) =>
        dispatch(actions.headerSearchTyped(event.currentTarget.value))
      }
    />
  );
}
