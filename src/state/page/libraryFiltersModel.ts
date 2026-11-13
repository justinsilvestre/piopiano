/** The state of the library's filter chips, shared by their update and their views. */
import type { Counts, Facet } from "#state/library/facets.ts";

export type Options = Readonly<{
  counts: Counts;
  summary: Readonly<{ pieces: number; collections: number }>;
  hiddenForUnknownGrade: number;
  withSourceFacet: boolean;
}>;

/** `swipeStart` is where a touch on a sheet began, measured down from the top of the screen. */
export type Model = Readonly<{
  open: Panel | undefined;
  composerSearch: string;
  swipeStart: number | undefined;
}>;

/** A facet's bottom sheet on phones, or the A–Z list of composers on wide screens. */
export type Panel = { kind: "Sheet"; value: Facet } | { kind: "ComposerList" };

/** The id of the element that holds the A–Z list of composers and the button that opens it. A press outside it closes the list. */
export const composerListId = "composer-list";
