/**
 * The header of Home, the Library, and a collection's page: the switch between Home and the Library, the search, the keyboard status, and Settings.
 * On phones the switch becomes a bar of tabs along the bottom of the screen.
 */

/** Where the header is shown. A collection's page belongs to the Library. */
export type Place = "AtHome" | "AtLibrary" | "AtCollection";

/** The `aria-current` value of the Home and Library tabs. On a collection's page the Library tab is marked as the section the page belongs to, not as the page itself. */
export function currentMarks(
  place: Place,
): readonly [string | undefined, string | undefined] {
  switch (place) {
    case "AtHome":
      return ["page", undefined];
    case "AtLibrary":
      return [undefined, "page"];
    case "AtCollection":
      return [undefined, "true"];
  }
}
